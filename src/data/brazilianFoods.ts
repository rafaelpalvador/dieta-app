import type { DailyGoals } from '../types/diet'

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
