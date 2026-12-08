import { SAMPLE_PLATES } from '../data/brazilianFoods'
import type {
  DailyGoals,
  FoodItem,
  GeminiModelId,
  MealEntry,
  MealType,
  PlateAnalysisResult,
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

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models'

const PLATE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    mealTitle: {
      type: 'STRING',
      description: 'Título curto e natural do prato em português do Brasil (ex: Arroz, feijão, frango grelhado e salada).',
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
      description: 'Uma frase curta e útil em português comentando o equilíbrio nutricional do prato ou alguma observação importante (ex: molho/azeite oculto).',
    },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING', description: 'Nome do alimento em português do Brasil.' },
          portion: { type: 'STRING', description: 'Medida caseira estimada (ex: 4 col. de sopa, 1 filé médio, 1 concha).' },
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

function parseGeminiError(status: number, bodyText: string): string {
  try {
    const parsed = JSON.parse(bodyText)
    const msg = parsed?.error?.message
    if (status === 400 && msg?.toLowerCase().includes('api key')) {
      return 'Chave da Gemini API inválida. Verifique a chave em Ajustes.'
    }
    if (status === 403) {
      return 'Acesso negado pela Gemini API. Confira se a chave está ativa no Google AI Studio.'
    }
    if (status === 429) {
      return 'Limite de requisições da Gemini API atingido no momento. Tente novamente em alguns segundos.'
    }
    if (msg) return `Erro da Gemini API: ${msg}`
  } catch {
    // ignore parse failure
  }
  return `Falha ao consultar a Gemini API (HTTP ${status}).`
}

export async function analyzePlatePhoto(
  base64Image: string,
  mimeType: string,
  apiKey: string,
  model: GeminiModelId = 'gemini-2.5-flash'
): Promise<PlateAnalysisResult> {
  const cleanKey = apiKey.trim()
  if (!cleanKey) {
    throw new Error('Configure sua chave da Gemini API em Ajustes para analisar fotos reais.')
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

  const url = `${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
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
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(parseGeminiError(response.status, errText))
  }

  const data = await response.json()
  const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!rawText) {
    throw new Error('A IA não retornou uma análise válida para esta imagem. Tente uma foto mais nítida do prato.')
  }

  const parsed = JSON.parse(rawText) as {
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
    throw new Error('Não encontrei alimentos claros nessa foto. Tente fotografar o prato de cima com boa iluminação.')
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
    source: 'gemini',
  }
}

export async function testGeminiConnection(
  apiKey: string,
  model: GeminiModelId = 'gemini-2.5-flash'
): Promise<string> {
  const cleanKey = apiKey.trim()
  if (!cleanKey) {
    throw new Error('Informe a chave da Gemini API primeiro.')
  }

  const url = `${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Responda apenas: OK' }] }],
      generationConfig: { maxOutputTokens: 16, temperature: 0 },
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(parseGeminiError(response.status, errText))
  }

  return `Conexão confirmada com ${model}!`
}

export async function askGeminiDietAssistant(
  question: string,
  meals: MealEntry[],
  goals: DailyGoals,
  apiKey: string,
  model: GeminiModelId = 'gemini-2.5-flash'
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
    alimentos: m.items.map((it) => `${it.name} (${it.portion}, ${it.calories} kcal, ${it.protein}g prot)`),
  }))

  const systemPrompt = [
    'Você é o assistente pessoal de dieta do app PratoCerto. Responda em português do Brasil, de forma direta, acolhedora e objetiva.',
    'Use EXCLUSIVAMENTE os dados do histórico alimentar abaixo para responder sobre o que o usuário comeu hoje ou na semana. Nunca invente refeições que não estão nos dados.',
    'Quando o usuário perguntar "o que comi hoje", liste cada refeição de hoje com horário, calorias e proteína, e mostre o total acumulado versus a meta diária.',
    'Se faltar proteína ou calorias e o usuário pedir sugestão, sugira opções práticas e comuns no Brasil que caibam exatamente no restante da meta.',
    'Mantenha a formatação limpa, legível no celular, com quebras de linha curtas (sem tabelas enormes).',
    '',
    `DATA DE HOJE: ${todayKey}`,
    `METAS DIÁRIAS: ${goals.calories} kcal | ${goals.protein}g proteína | ${goals.carbs}g carboidrato | ${goals.fat}g gordura`,
    `TOTAL DE HOJE ATÉ AGORA: ${todayTotals.calories} kcal | ${todayTotals.protein}g proteína | ${todayTotals.carbs}g carbo | ${todayTotals.fat}g gordura`,
    `REFEIÇÕES DOS ÚLTIMOS 7 DIAS (JSON):`,
    JSON.stringify(mealsContext),
  ].join('\n')

  const url = `${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\nPERGUNTA DO USUÁRIO: ${question}` }],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 700,
      },
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(parseGeminiError(response.status, errText))
  }

  const data = await response.json()
  const answer: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!answer) {
    throw new Error('Não consegui gerar uma resposta agora.')
  }
  return answer.trim()
}

export async function simulateDemoPlateAnalysis(
  sampleId?: 'cafe' | 'almoco' | 'jantar'
): Promise<PlateAnalysisResult> {
  // Brief natural pause to show scan feedback
  await new Promise((resolve) => setTimeout(resolve, 850))

  const chosen =
    (sampleId && SAMPLE_PLATES.find((s) => s.id === sampleId)) ||
    SAMPLE_PLATES.find((s) => s.mealType === guessMealTypeByHour(new Date())) ||
    SAMPLE_PLATES[0]

  return {
    mealTitle: chosen.analysis.mealTitle,
    mealType: chosen.analysis.mealType,
    confidence: chosen.analysis.confidence,
    notes: `${chosen.analysis.notes} (Modo demonstração: adicione sua chave gratuita do Gemini em Ajustes para reconhecer qualquer foto real.)`,
    items: chosen.analysis.items.map((item) => ({
      ...item,
      id: createId('food'),
    })),
    source: 'demo',
  }
}
