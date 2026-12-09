import type {
  DailyGoals,
  FoodItem,
  GeminiModelOption,
  MealEntry,
  MealType,
  PlateAnalysisResult,
  UserProfile,
} from '../types/diet'
import {
  addDays,
  createId,
  formatTimePtBr,
  guessMealTypeByHour,
  MEAL_TYPE_LABELS,
  sumMeals,
  toLocalDateKey,
} from '../utils/date'
import {
  calculateNutritionPlan,
  getActivityLabel,
  getObjectiveLabel,
} from '../utils/nutrition'

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta'

/**
 * Current Google AI Studio models (Dec 2026).
 * Users can also refresh the live catalog directly from Google AI via fetchAvailableGeminiModels().
 */
export const CURATED_GEMINI_MODELS: GeminiModelOption[] = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Recomendado · grátis e rápido)' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Flash mais inteligente · grátis)' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (Estável e equilibrado · grátis)' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Ultra rápido · grátis)' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Avançado rápido · plano pago)' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Máxima precisão · plano pago)' },
]

const FALLBACK_MODEL_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
]

const PLATE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    mealTitle: {
      type: 'STRING',
      description:
        'Título curto e natural do prato em português do Brasil (ex: Arroz, feijão, frango grelhado e salada).',
    },
    mealType: {
      type: 'STRING',
      enum: ['cafe', 'almoco', 'lanche', 'jantar'],
      description: 'Tipo de refeição mais provável.',
    },
    confidence: {
      type: 'STRING',
      enum: ['alta', 'media', 'baixa'],
      description: 'Nível de confiança na estimativa visual.',
    },
    notes: {
      type: 'STRING',
      description:
        'Uma frase curta e útil em português comentando o equilíbrio nutricional do prato ou alguma observação importante (ex: molho/azeite oculto).',
    },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING', description: 'Nome do alimento em português do Brasil.' },
          portion: {
            type: 'STRING',
            description: 'Medida caseira estimada (ex: 4 col. de sopa, 1 filé médio, 1 concha).',
          },
          grams: { type: 'NUMBER', description: 'Peso estimado em gramas.' },
          calories: { type: 'NUMBER', description: 'Calorias (kcal) estimadas para a porção.' },
          protein: { type: 'NUMBER', description: 'Proteína em gramas (g).' },
          carbs: { type: 'NUMBER', description: 'Carboidratos em gramas (g).' },
          fat: { type: 'NUMBER', description: 'Gorduras totais em gramas (g).' },
        },
        required: ['name', 'portion', 'grams', 'calories', 'protein', 'carbs', 'fat'],
      },
    },
  },
  required: ['mealTitle', 'mealType', 'confidence', 'notes', 'items'],
}

export function parseGeminiError(status: number, bodyText: string): string {
  try {
    const parsed = JSON.parse(bodyText)
    const msg = parsed?.error?.message
    if (status === 400 && msg?.toLowerCase().includes('api key')) {
      return 'Chave da Gemini API inválida. Verifique a chave em Ajustes.'
    }
    if (status === 403) {
      return 'Acesso negado pela Gemini API. Confira se a chave está ativa no Google AI Studio.'
    }
    if (status === 404) {
      return `Modelo não encontrado na sua conta Google AI (${msg || 'HTTP 404'}). Atualize a lista de modelos em Ajustes.`
    }
    if (status === 429) {
      return 'Limite de requisições da Gemini API atingido no momento. Tente novamente em alguns segundos ou troque para Gemini 3.5 Flash-Lite em Ajustes.'
    }
    if (msg) return `Erro da Gemini API: ${msg}`
  } catch {
    // ignore parse failure
  }
  return `Falha ao consultar a Gemini API (HTTP ${status}).`
}

export function extractTextFromResponse(data: unknown): string | undefined {
  const parts = (
    data as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>
    }
  )?.candidates?.[0]?.content?.parts
  if (!Array.isArray(parts)) return undefined
  // Prefer non-thought text parts (Gemini 3/4 thinking models may emit thought parts first)
  const answerPart = parts.find((p) => typeof p?.text === 'string' && !p.thought)
  if (answerPart?.text) return answerPart.text
  const anyText = parts.find((p) => typeof p?.text === 'string')
  return anyText?.text
}

export function parseJsonLoose(rawText: string): unknown {
  const trimmed = rawText.trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim())
    }
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1))
    }
    throw new Error('Resposta da IA não estava em formato JSON válido.')
  }
}

async function generateWithFallback(
  apiKey: string,
  preferredModel: string,
  payload: Record<string, unknown>
): Promise<{ data: unknown; modelUsed: string }> {
  const cleanKey = apiKey.trim()
  const candidates = [
    preferredModel.trim() || 'gemini-4-hydrogen',
    ...FALLBACK_MODEL_CHAIN.filter((m) => m !== preferredModel.trim()),
  ]

  let lastError: Error | null = null

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i]
    const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (response.ok) {
      const data = await response.json()
      return { data, modelUsed: model }
    }

    const errText = await response.text()
    lastError = new Error(parseGeminiError(response.status, errText))

    // Retry next compatible model only if this model isn't enabled/found on the user's tier
    if (response.status === 404 || (response.status === 403 && i === 0)) {
      continue
    }
    throw lastError
  }

  throw lastError || new Error('Nenhum modelo Gemini disponível respondeu.')
}

export async function analyzePlatePhoto(
  base64Image: string,
  mimeType: string,
  apiKey: string,
  model = 'gemini-4-hydrogen'
): Promise<PlateAnalysisResult> {
  const cleanKey = apiKey.trim()
  if (!cleanKey) {
    throw new Error('Configure sua chave da Gemini API para analisar fotos de pratos.')
  }

  const suggestedMealType = guessMealTypeByHour(new Date())
  const prompt = [
    'Você é um nutricionista brasileiro especialista em estimativa visual de porções (tabela TACO / TBCA).',
    'Analise a foto deste prato e identifique cada alimento visível separadamente.',
    'Estime pesos realistas em gramas e medidas caseiras comuns no Brasil, além de calorias (kcal), proteínas (g), carboidratos (g) e gorduras (g).',
    'Se houver gordura de preparo evidente (como azeite brilhando, fritura ou queijo derretido), inclua ou contabilize realisticamente.',
    `Horário local atual sugere mealType "${suggestedMealType}", mas ajuste se o alimento indicar claramente outro horário (ex: ovos/pão/café -> cafe).`,
    'Responda estritamente no JSON estruturado solicitado, em português do Brasil.',
  ].join('\n')

  const { data, modelUsed } = await generateWithFallback(cleanKey, model, {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType,
              data: base64Image,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: PLATE_RESPONSE_SCHEMA,
    },
  })

  const rawText = extractTextFromResponse(data)
  if (!rawText) {
    throw new Error(
      'A IA não retornou uma análise válida para esta imagem. Tente fotografar o prato com boa iluminação.'
    )
  }

  const parsed = parseJsonLoose(rawText) as {
    mealTitle?: string
    mealType?: MealType
    confidence?: 'alta' | 'media' | 'baixa'
    notes?: string
    items?: Array<Partial<FoodItem>>
  }

  const items: FoodItem[] = (parsed.items || [])
    .filter((it) => it && it.name)
    .map((it) => ({
      id: createId('food'),
      name: String(it.name).trim(),
      portion: String(it.portion || `${Math.round(Number(it.grams) || 100)}g`).trim(),
      grams: Math.max(1, Math.round(Number(it.grams) || 100)),
      calories: Math.max(0, Math.round(Number(it.calories) || 0)),
      protein: Math.max(0, Math.round((Number(it.protein) || 0) * 10) / 10),
      carbs: Math.max(0, Math.round((Number(it.carbs) || 0) * 10) / 10),
      fat: Math.max(0, Math.round((Number(it.fat) || 0) * 10) / 10),
    }))

  if (items.length === 0) {
    throw new Error(
      'Não encontrei alimentos claros nessa foto. Tente fotografar o prato de cima com boa iluminação.'
    )
  }

  const validMealTypes: MealType[] = ['cafe', 'almoco', 'lanche', 'jantar']
  const mealType = validMealTypes.includes(parsed.mealType as MealType)
    ? (parsed.mealType as MealType)
    : suggestedMealType

  return {
    mealTitle: parsed.mealTitle?.trim() || items.slice(0, 3).map((i) => i.name).join(', '),
    mealType,
    confidence: parsed.confidence || 'media',
    notes: parsed.notes?.trim() || 'Revise as porções estimadas e ajuste se necessário antes de salvar.',
    items,
    modelUsed,
    source: 'gemini',
  }
}

export async function fetchAvailableGeminiModels(apiKey: string): Promise<GeminiModelOption[]> {
  const cleanKey = apiKey.trim()
  if (!cleanKey) return CURATED_GEMINI_MODELS

  const url = `${GEMINI_API_BASE}/models?key=${encodeURIComponent(cleanKey)}&pageSize=100`
  const response = await fetch(url)
  if (!response.ok) {
    const errText = await response.text()
    throw new Error(parseGeminiError(response.status, errText))
  }

  const data = (await response.json()) as {
    models?: Array<{
      name?: string
      displayName?: string
      supportedGenerationMethods?: string[]
    }>
  }

  const skipPattern = /(embedding|tts|live|transcribe|image|imagen|veo|aqa|robotics|computer-use|deep-research|2\.0|1\.5|1\.0)/i

  const liveModels: GeminiModelOption[] = (data.models || [])
    .filter((m) => {
      if (!m.name || !m.supportedGenerationMethods?.includes('generateContent')) return false
      const shortId = m.name.replace(/^models\//, '')
      return shortId.startsWith('gemini-') && !skipPattern.test(shortId)
    })
    .map((m) => {
      const id = (m.name || '').replace(/^models\//, '')
      const curated = CURATED_GEMINI_MODELS.find((c) => c.id === id)
      return {
        id,
        label: curated ? curated.label : `${m.displayName || id} (${id})`,
      }
    })

  if (liveModels.length === 0) return CURATED_GEMINI_MODELS

  // Keep curated preferred order first, then any newly released models from Google AI
  const ordered: GeminiModelOption[] = []
  for (const curated of CURATED_GEMINI_MODELS) {
    const found = liveModels.find((m) => m.id === curated.id)
    if (found) ordered.push(found)
  }
  for (const m of liveModels) {
    if (!ordered.some((o) => o.id === m.id)) {
      ordered.push(m)
    }
  }
  return ordered
}

export async function testGeminiConnection(
  apiKey: string,
  model = 'gemini-4-hydrogen'
): Promise<{ message: string; modelUsed: string }> {
  const cleanKey = apiKey.trim()
  if (!cleanKey) {
    throw new Error('Informe a chave da Gemini API primeiro.')
  }

  const { modelUsed } = await generateWithFallback(cleanKey, model, {
    contents: [{ role: 'user', parts: [{ text: 'Responda apenas: OK' }] }],
    generationConfig: { temperature: 0 },
  })

  return {
    message: `Conexão confirmada com ${modelUsed}!`,
    modelUsed,
  }
}

export async function askGeminiDietAssistant(
  question: string,
  meals: MealEntry[],
  goals: DailyGoals,
  apiKey: string,
  model = 'gemini-4-hydrogen',
  profile?: UserProfile
): Promise<string> {
  const cleanKey = apiKey.trim()
  if (!cleanKey) {
    throw new Error('Sem chave Gemini configurada.')
  }

  const todayKey = toLocalDateKey(new Date())
  const cutoffKey = addDays(todayKey, -6)
  const recentMeals = meals
    .filter((m) => m.date >= cutoffKey)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  const todayMeals = recentMeals.filter((m) => m.date === todayKey)
  const todayTotals = sumMeals(todayMeals)

  const mealsContext = recentMeals.map((m) => ({
    data: m.date === todayKey ? `${m.date} (HOJE)` : m.date,
    hora: formatTimePtBr(m.timestamp),
    tipo: MEAL_TYPE_LABELS[m.mealType],
    prato: m.title,
    kcal: m.totalCalories,
    proteina_g: m.totalProtein,
    carbo_g: m.totalCarbs,
    gordura_g: m.totalFat,
    alimentos: m.items.map(
      (it) => `${it.name} (${it.portion}, ${it.calories} kcal, ${it.protein}g prot)`
    ),
  }))

  let profileContext = 'PERFIL DO USUÁRIO: ainda não informado.'
  if (profile) {
    const plan = calculateNutritionPlan(profile)
    profileContext = [
      `PERFIL DO USUÁRIO: ${profile.name ? `${profile.name}, ` : ''}${profile.sex}, ${profile.age} anos, ${profile.weightKg} kg, ${profile.heightCm} cm${profile.targetWeightKg ? ` (peso alvo: ${profile.targetWeightKg} kg)` : ''}.`,
      `ATIVIDADE: ${getActivityLabel(profile.activityLevel)} | OBJETIVO: ${getObjectiveLabel(profile.objective)}.`,
      `CÁLCULO NUTRICIONAL (Mifflin-St Jeor): IMC ${plan.bmi} (${plan.bmiCategory}), TMB ${plan.bmr} kcal, Gasto diário (GET) ${plan.tdee} kcal, Água recomendada ${plan.waterLiters} L/dia.`,
    ].join('\n')
  }

  const systemPrompt = [
    'Você é o assistente pessoal de dieta do app PratoCerto. Responda em português do Brasil, de forma direta, acolhedora e objetiva.',
    'Use EXCLUSIVAMENTE os dados do histórico alimentar e do perfil abaixo para responder. Nunca invente refeições que não estão nos dados.',
    'Quando o usuário perguntar "o que comi hoje", liste cada refeição de hoje com horário, calorias e proteína, e mostre o total acumulado versus a meta diária.',
    'Se faltar proteína ou calorias e o usuário pedir sugestão, sugira opções práticas e comuns no Brasil que caibam exatamente no restante da meta.',
    'Mantenha a formatação limpa, legível no celular, com quebras de linha curtas (sem tabelas enormes).',
    '',
    profileContext,
    `DATA DE HOJE: ${todayKey}`,
    `METAS DIÁRIAS ATUAIS: ${goals.calories} kcal | ${goals.protein}g proteína | ${goals.carbs}g carboidrato | ${goals.fat}g gordura`,
    `TOTAL DE HOJE ATÉ AGORA: ${todayTotals.calories} kcal | ${todayTotals.protein}g proteína | ${todayTotals.carbs}g carbo | ${todayTotals.fat}g gordura`,
    'REFEIÇÕES DOS ÚLTIMOS 7 DIAS (JSON):',
    JSON.stringify(mealsContext),
  ].join('\n')

  const { data } = await generateWithFallback(cleanKey, model, {
    contents: [
      {
        role: 'user',
        parts: [{ text: `${systemPrompt}\n\nPERGUNTA DO USUÁRIO: ${question}` }],
      },
    ],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 4096,
    },
  })

  const answer = extractTextFromResponse(data)
  if (!answer) {
    throw new Error('Não consegui gerar uma resposta agora.')
  }
  return answer.trim()
}
