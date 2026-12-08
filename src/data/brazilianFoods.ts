import almocoSampleImg from '../assets/samples/almoco.jpg'
import cafeSampleImg from '../assets/samples/cafe.jpg'
import jantarSampleImg from '../assets/samples/jantar.jpg'
import type { DailyGoals, FoodItem, MealEntry, MealType, PlateAnalysisResult } from '../types/diet'
import { addDays, parseLocalDateKey, sumMacros, toLocalDateKey } from '../utils/date'

export interface QuickFoodPreset {
  name: string
  portion: string
  grams: number
  calories: number
  protein: number
  carbs: number
  fat: number
}

export const GOAL_PRESETS: Array<{ label: string; subtitle: string; goals: DailyGoals }> = [
  {
    label: 'Emagrecimento',
    subtitle: 'Déficit leve com proteína alta',
    goals: { calories: 1800, protein: 140, carbs: 175, fat: 58 },
  },
  {
    label: 'Manutenção',
    subtitle: 'Equilíbrio diário sustentável',
    goals: { calories: 2150, protein: 145, carbs: 235, fat: 68 },
  },
  {
    label: 'Hipertrofia',
    subtitle: 'Superávit limpo para ganho muscular',
    goals: { calories: 2600, protein: 175, carbs: 315, fat: 72 },
  },
]

export const QUICK_BRAZILIAN_FOODS: QuickFoodPreset[] = [
  { name: 'Arroz branco cozido', portion: '4 col. de sopa', grams: 120, calories: 154, protein: 3.1, carbs: 33.8, fat: 0.3 },
  { name: 'Feijão carioca cozido', portion: '1 concha média', grams: 100, calories: 76, protein: 4.8, carbs: 13.6, fat: 0.5 },
  { name: 'Peito de frango grelhado', portion: '1 filé médio', grams: 150, calories: 239, protein: 46.5, carbs: 0, fat: 4.8 },
  { name: 'Ovo mexido (2 unid.)', portion: '2 unidades', grams: 100, calories: 155, protein: 11.2, carbs: 1.5, fat: 11.4 },
  { name: 'Pão integral fatiado', portion: '2 fatias', grams: 50, calories: 124, protein: 5.2, carbs: 22.1, fat: 1.8 },
  { name: 'Banana prata', portion: '1 unidade média', grams: 90, calories: 88, protein: 1.1, carbs: 23.4, fat: 0.2 },
  { name: 'Aveia em flocos', portion: '2 col. de sopa', grams: 30, calories: 116, protein: 4.2, carbs: 19.8, fat: 2.3 },
  { name: 'Whey protein concentrado', portion: '1 scoop', grams: 30, calories: 120, protein: 24, carbs: 3, fat: 1.5 },
  { name: 'Iogurte natural integral', portion: '1 pote', grams: 170, calories: 115, protein: 6.8, carbs: 8.5, fat: 6.1 },
  { name: 'Batata doce assada', portion: '1 porção média', grams: 150, calories: 135, protein: 2.2, carbs: 31.5, fat: 0.2 },
  { name: 'Filé de tilápia grelhado', portion: '1 filé grande', grams: 160, calories: 205, protein: 41.6, carbs: 0, fat: 4.1 },
  { name: 'Tapioca com queijo minas', portion: '1 unidade', grams: 110, calories: 245, protein: 10.5, carbs: 35.0, fat: 6.8 },
  { name: 'Salada verde com tomate', portion: '1 porção', grams: 90, calories: 22, protein: 1.2, carbs: 4.2, fat: 0.2 },
  { name: 'Azeite de oliva extra virgem', portion: '1 col. de sobremesa', grams: 8, calories: 72, protein: 0, carbs: 0, fat: 8 },
]

export interface SamplePlateOption {
  id: 'cafe' | 'almoco' | 'jantar'
  label: string
  subtitle: string
  imageUrl: string
  mealType: MealType
  analysis: Omit<PlateAnalysisResult, 'items' | 'source'> & { items: Omit<FoodItem, 'id'>[] }
}

export const SAMPLE_PLATES: SamplePlateOption[] = [
  {
    id: 'almoco',
    label: 'Almoço brasileiro',
    subtitle: 'Arroz, feijão, frango grelhado e salada',
    imageUrl: almocoSampleImg,
    mealType: 'almoco',
    analysis: {
      mealTitle: 'Arroz, feijão, frango grelhado e salada',
      mealType: 'almoco',
      confidence: 'alta',
      notes: 'Prato super equilibrado: ótima combinação de proteína magra, carboidrato complexo e fibras da salada.',
      items: [
        { name: 'Peito de frango grelhado', portion: '1 filé médio', grams: 155, calories: 246, protein: 48.0, carbs: 0, fat: 5.0 },
        { name: 'Arroz branco cozido', portion: '4 col. de sopa', grams: 120, calories: 154, protein: 3.1, carbs: 33.8, fat: 0.3 },
        { name: 'Feijão carioca cozido', portion: '1 concha média', grams: 110, calories: 84, protein: 5.3, carbs: 15.0, fat: 0.6 },
        { name: 'Salada de alface e tomate', portion: '1 porção', grams: 80, calories: 19, protein: 1.0, carbs: 3.7, fat: 0.2 },
        { name: 'Azeite no preparo', portion: '1 col. de chá', grams: 5, calories: 45, protein: 0, carbs: 0, fat: 5.0 },
      ],
    },
  },
  {
    id: 'cafe',
    label: 'Café da manhã proteico',
    subtitle: 'Ovos mexidos, pão integral, banana e aveia',
    imageUrl: cafeSampleImg,
    mealType: 'cafe',
    analysis: {
      mealTitle: 'Ovos mexidos, pão integral e banana com aveia',
      mealType: 'cafe',
      confidence: 'alta',
      notes: 'Bom início de dia com energia gradual da aveia e saciedade dos ovos mexidos.',
      items: [
        { name: 'Ovos mexidos', portion: '3 ovos', grams: 150, calories: 232, protein: 16.8, carbs: 2.2, fat: 17.1 },
        { name: 'Pão de forma integral tostado', portion: '2 fatias', grams: 55, calories: 136, protein: 5.7, carbs: 24.3, fat: 2.0 },
        { name: 'Banana prata', portion: '1 unidade média', grams: 90, calories: 88, protein: 1.1, carbs: 23.4, fat: 0.2 },
        { name: 'Aveia em flocos', portion: '1 col. de sopa', grams: 15, calories: 58, protein: 2.1, carbs: 9.9, fat: 1.1 },
        { name: 'Café expresso sem açúcar', portion: '1 xícara', grams: 50, calories: 4, protein: 0.2, carbs: 0.5, fat: 0 },
      ],
    },
  },
  {
    id: 'jantar',
    label: 'Jantar leve',
    subtitle: 'Tilápia grelhada, batata doce e brócolis',
    imageUrl: jantarSampleImg,
    mealType: 'jantar',
    analysis: {
      mealTitle: 'Tilápia grelhada, batata doce assada e brócolis',
      mealType: 'jantar',
      confidence: 'alta',
      notes: 'Jantar leve e rico em proteína de fácil digestão, excelente para fechar a meta proteica da noite.',
      items: [
        { name: 'Filé de tilápia grelhado', portion: '1 filé grande', grams: 170, calories: 218, protein: 44.2, carbs: 0, fat: 4.4 },
        { name: 'Batata doce em cubos assada', portion: '1 porção média', grams: 160, calories: 144, protein: 2.4, carbs: 33.6, fat: 0.2 },
        { name: 'Brócolis salteado com gergelim', portion: '1 porção', grams: 110, calories: 54, protein: 3.6, carbs: 6.9, fat: 1.8 },
        { name: 'Azeite de oliva', portion: '1 col. de chá', grams: 5, calories: 45, protein: 0, carbs: 0, fat: 5.0 },
      ],
    },
  },
]

function buildSampleMeal(
  sampleId: string,
  dateKey: string,
  hour: number,
  minute: number,
  mealType: MealType,
  title: string,
  items: Omit<FoodItem, 'id'>[],
  photoDataUrl?: string,
  notes?: string
): MealEntry {
  const fullItems: FoodItem[] = items.map((it, idx) => ({ ...it, id: `${sampleId}_item_${idx}` }))
  const totals = sumMacros(fullItems)
  const d = parseLocalDateKey(dateKey)
  d.setHours(hour, minute, 0, 0)
  return {
    id: sampleId,
    date: dateKey,
    timestamp: d.toISOString(),
    mealType,
    title,
    items: fullItems,
    totalCalories: totals.calories,
    totalProtein: totals.protein,
    totalCarbs: totals.carbs,
    totalFat: totals.fat,
    photoDataUrl,
    notes,
    confidence: 'alta',
    source: 'demo',
    isSample: true,
  }
}

/**
 * Generates realistic sample meals for today and the previous 5 days
 * using deterministic IDs so StrictMode double-effects never duplicate rows.
 */
export function generateSampleWeekMeals(): MealEntry[] {
  const today = toLocalDateKey(new Date())
  const meals: MealEntry[] = [
    // Today (Breakfast + Lunch so there's still room to add dinner or ask "quanto falta?")
    buildSampleMeal(
      'sample_d0_cafe',
      today,
      8,
      15,
      'cafe',
      SAMPLE_PLATES[1].analysis.mealTitle,
      SAMPLE_PLATES[1].analysis.items,
      cafeSampleImg,
      SAMPLE_PLATES[1].analysis.notes
    ),
    buildSampleMeal(
      'sample_d0_almoco',
      today,
      12,
      40,
      'almoco',
      SAMPLE_PLATES[0].analysis.mealTitle,
      SAMPLE_PLATES[0].analysis.items,
      almocoSampleImg,
      SAMPLE_PLATES[0].analysis.notes
    ),
    // Yesterday
    buildSampleMeal(
      'sample_d1_cafe',
      addDays(today, -1),
      8,
      0,
      'cafe',
      'Tapioca com queijo minas e café',
      [
        { name: 'Tapioca com queijo minas', portion: '1 unidade', grams: 120, calories: 270, protein: 12, carbs: 38, fat: 7.5 },
        { name: 'Ovo cozido', portion: '2 unidades', grams: 100, calories: 146, protein: 12.6, carbs: 1.1, fat: 9.8 },
      ]
    ),
    buildSampleMeal(
      'sample_d1_almoco',
      addDays(today, -1),
      13,
      5,
      'almoco',
      'Arroz, feijão, carne moída magra e legumes',
      [
        { name: 'Patinho moído refogado', portion: '5 col. de sopa', grams: 140, calories: 258, protein: 42.0, carbs: 0, fat: 8.8 },
        { name: 'Arroz branco cozido', portion: '4 col. de sopa', grams: 130, calories: 167, protein: 3.3, carbs: 36.6, fat: 0.3 },
        { name: 'Feijão preto cozido', portion: '1 concha', grams: 100, calories: 77, protein: 4.5, carbs: 14.0, fat: 0.5 },
        { name: 'Legumes no vapor', portion: '1 porção', grams: 120, calories: 52, protein: 2.1, carbs: 10.5, fat: 0.3 },
      ]
    ),
    buildSampleMeal(
      'sample_d1_lanche',
      addDays(today, -1),
      16,
      30,
      'lanche',
      'Iogurte natural com whey e morango',
      [
        { name: 'Iogurte natural integral', portion: '1 pote', grams: 170, calories: 115, protein: 6.8, carbs: 8.5, fat: 6.1 },
        { name: 'Whey protein', portion: '1 scoop', grams: 30, calories: 120, protein: 24.0, carbs: 3.0, fat: 1.5 },
        { name: 'Morangos frescos', portion: '6 unidades', grams: 90, calories: 29, protein: 0.6, carbs: 6.9, fat: 0.3 },
      ]
    ),
    buildSampleMeal(
      'sample_d1_jantar',
      addDays(today, -1),
      20,
      10,
      'jantar',
      SAMPLE_PLATES[2].analysis.mealTitle,
      SAMPLE_PLATES[2].analysis.items,
      jantarSampleImg,
      SAMPLE_PLATES[2].analysis.notes
    ),
    // -2 days
    buildSampleMeal('sample_d2_cafe', addDays(today, -2), 8, 25, 'cafe', 'Pão integral com ovos e mamão', [
      { name: 'Pão integral', portion: '2 fatias', grams: 50, calories: 124, protein: 5.2, carbs: 22.1, fat: 1.8 },
      { name: 'Ovos mexidos', portion: '3 unidades', grams: 150, calories: 232, protein: 16.8, carbs: 2.2, fat: 17.1 },
      { name: 'Mamão papaia', portion: '1/2 unidade', grams: 140, calories: 56, protein: 0.7, carbs: 14.6, fat: 0.1 },
    ]),
    buildSampleMeal('sample_d2_almoco', addDays(today, -2), 12, 50, 'almoco', 'Frango grelhado com purê de batata e brócolis', [
      { name: 'Peito de frango grelhado', portion: '1 filé grande', grams: 180, calories: 286, protein: 55.8, carbs: 0, fat: 5.8 },
      { name: 'Purê de batata inglesa', portion: '4 col. de sopa', grams: 160, calories: 178, protein: 3.2, carbs: 31.2, fat: 4.5 },
      { name: 'Brócolis cozido', portion: '1 porção', grams: 100, calories: 35, protein: 2.4, carbs: 6.6, fat: 0.4 },
    ]),
    buildSampleMeal('sample_d2_lanche', addDays(today, -2), 16, 45, 'lanche', 'Vitamina de banana com aveia e whey', [
      { name: 'Leite desnatado', portion: '250 ml', grams: 250, calories: 88, protein: 8.5, carbs: 12.5, fat: 0.5 },
      { name: 'Whey protein', portion: '1 scoop', grams: 30, calories: 120, protein: 24.0, carbs: 3.0, fat: 1.5 },
      { name: 'Banana prata', portion: '1 unidade', grams: 90, calories: 88, protein: 1.1, carbs: 23.4, fat: 0.2 },
      { name: 'Aveia em flocos', portion: '2 col. de sopa', grams: 30, calories: 116, protein: 4.2, carbs: 19.8, fat: 2.3 },
    ]),
    buildSampleMeal('sample_d2_jantar', addDays(today, -2), 20, 20, 'jantar', 'Omelete de queijo com salada', [
      { name: 'Omelete (3 ovos + queijo)', portion: '1 porção', grams: 195, calories: 358, protein: 27.5, carbs: 3.2, fat: 25.6 },
      { name: 'Salada verde com tomate', portion: '1 tigela', grams: 110, calories: 28, protein: 1.4, carbs: 5.2, fat: 0.3 },
    ]),
    // -3 days
    buildSampleMeal('sample_d3_cafe', addDays(today, -3), 8, 10, 'cafe', 'Cuscuz com ovos e queijo coalho', [
      { name: 'Cuscuz de milho cozido', portion: '1 porção', grams: 130, calories: 147, protein: 2.9, carbs: 32.9, fat: 0.9 },
      { name: 'Ovos mexidos', portion: '2 unidades', grams: 100, calories: 155, protein: 11.2, carbs: 1.5, fat: 11.4 },
      { name: 'Queijo coalho grelhado', portion: '2 fatias', grams: 50, calories: 158, protein: 10.5, carbs: 1.2, fat: 12.4 },
    ]),
    buildSampleMeal('sample_d3_almoco', addDays(today, -3), 13, 15, 'almoco', 'Macarrão integral à bolonhesa', [
      { name: 'Macarrão integral cozido', portion: '1 prato raso', grams: 180, calories: 224, protein: 9.2, carbs: 46.8, fat: 1.4 },
      { name: 'Molho à bolonhesa com patinho', portion: '2 conchas', grams: 180, calories: 275, protein: 34.0, carbs: 9.5, fat: 10.5 },
    ]),
    buildSampleMeal('sample_d3_jantar', addDays(today, -3), 19, 50, 'jantar', 'Sanduíche natural de frango desfiado', [
      { name: 'Pão integral', portion: '2 fatias', grams: 55, calories: 136, protein: 5.7, carbs: 24.3, fat: 2.0 },
      { name: 'Frango desfiado com ricota', portion: '1 recheio generoso', grams: 150, calories: 248, protein: 39.2, carbs: 3.1, fat: 8.2 },
    ]),
    // -4 days
    buildSampleMeal('sample_d4_cafe', addDays(today, -4), 8, 30, 'cafe', 'Iogurte grego com granola e frutas', [
      { name: 'Iogurte natural', portion: '1 pote', grams: 170, calories: 115, protein: 6.8, carbs: 8.5, fat: 6.1 },
      { name: 'Whey protein', portion: '1 scoop', grams: 30, calories: 120, protein: 24.0, carbs: 3.0, fat: 1.5 },
      { name: 'Granola sem açúcar', portion: '3 col. de sopa', grams: 40, calories: 172, protein: 4.8, carbs: 23.2, fat: 6.8 },
    ]),
    buildSampleMeal('sample_d4_almoco', addDays(today, -4), 12, 45, 'almoco', 'PF de alcatra grelhada com arroz e feijão', [
      { name: 'Bife de alcatra grelhado', portion: '1 bife médio', grams: 150, calories: 292, protein: 43.5, carbs: 0, fat: 12.6 },
      { name: 'Arroz branco cozido', portion: '4 col. de sopa', grams: 125, calories: 160, protein: 3.2, carbs: 35.2, fat: 0.3 },
      { name: 'Feijão carioca', portion: '1 concha', grams: 100, calories: 76, protein: 4.8, carbs: 13.6, fat: 0.5 },
      { name: 'Farofa leve', portion: '1 col. de sopa', grams: 20, calories: 82, protein: 0.5, carbs: 15.2, fat: 2.2 },
    ]),
    buildSampleMeal('sample_d4_lanche', addDays(today, -4), 17, 15, 'lanche', 'Pão de queijo e café com leite', [
      { name: 'Pão de queijo médio', portion: '2 unidades', grams: 80, calories: 256, protein: 5.4, carbs: 29.8, fat: 12.8 },
      { name: 'Café com leite semidesnatado', portion: '1 xícara', grams: 180, calories: 82, protein: 5.8, carbs: 8.6, fat: 2.8 },
    ]),
    buildSampleMeal('sample_d4_jantar', addDays(today, -4), 20, 30, 'jantar', 'Salmão grelhado com legumes assados', [
      { name: 'Salmão grelhado', portion: '1 posta', grams: 140, calories: 288, protein: 31.2, carbs: 0, fat: 17.5 },
      { name: 'Legumes assados variados', portion: '1 prato', grams: 180, calories: 124, protein: 3.4, carbs: 21.0, fat: 3.4 },
    ]),
    // -5 days
    buildSampleMeal('sample_d5_cafe', addDays(today, -5), 9, 0, 'cafe', 'Panqueca de banana com aveia e ovos', [
      { name: 'Panqueca fit (2 ovos, banana, aveia)', portion: '1 porção', grams: 220, calories: 368, protein: 16.5, carbs: 44.0, fat: 13.8 },
      { name: 'Pasta de amendoim integral', portion: '1 col. de sobremesa', grams: 12, calories: 72, protein: 3.1, carbs: 2.4, fat: 5.9 },
    ]),
    buildSampleMeal(
      'sample_d5_almoco',
      addDays(today, -5),
      13,
      30,
      'almoco',
      'Arroz, feijão, frango grelhado e salada',
      SAMPLE_PLATES[0].analysis.items,
      almocoSampleImg
    ),
    buildSampleMeal('sample_d5_jantar', addDays(today, -5), 20, 0, 'jantar', 'Sopa cremosa de abóbora com frango desfiado', [
      { name: 'Creme de abóbora cabotiá', portion: '2 conchas', grams: 280, calories: 162, protein: 3.6, carbs: 32.0, fat: 2.6 },
      { name: 'Peito de frango desfiado', portion: '4 col. de sopa', grams: 120, calories: 191, protein: 37.2, carbs: 0, fat: 3.8 },
      { name: 'Torradas integrais', portion: '3 unidades', grams: 30, calories: 112, protein: 3.4, carbs: 20.5, fat: 1.8 },
    ]),
  ]

  return meals
}
