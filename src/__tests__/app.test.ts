import { describe, expect, it } from 'vitest'
import { extractTextFromResponse, parseGeminiError, parseJsonLoose } from '../services/gemini'
import { answerLocally } from '../services/localAssistant'
import type { DailyGoals, MealEntry, UserProfile } from '../types/diet'
import {
  addDays,
  getRollingWeekKeys,
  sumMacros,
  sumMeals,
  toLocalDateKey,
} from '../utils/date'
import { calculateNutritionPlan, getBmiCategory } from '../utils/nutrition'

describe('Nutrition Calculator (Mifflin-St Jeor)', () => {
  it('calculates BMI, BMR, TDEE, water, and macros accurately for weight loss', () => {
    const profile: UserProfile = {
      name: 'Rafael',
      sex: 'masculino',
      age: 29,
      weightKg: 80,
      heightCm: 178,
      activityLevel: 'moderado',
      objective: 'emagrecer',
    }
    const plan = calculateNutritionPlan(profile)
    expect(plan.bmi).toBe(25.2)
    expect(plan.bmiCategory).toBe('Sobrepeso')
    expect(plan.bmr).toBe(1773)
    expect(plan.tdee).toBe(2748)
    expect(plan.waterLiters).toBe(2.8)
    expect(plan.recommendedGoals.calories).toBeLessThan(plan.tdee)
    expect(plan.recommendedGoals.protein).toBe(160)
    expect(plan.recommendedGoals.fat).toBe(64)
    expect(plan.recommendedGoals.carbs).toBeGreaterThan(150)
  })

  it('calculates surplus for muscle gain and enforces safe minimum calories', () => {
    const femaleGain: UserProfile = {
      sex: 'feminino',
      age: 25,
      weightKg: 58,
      heightCm: 165,
      activityLevel: 'leve',
      objective: 'ganhar',
    }
    const gainPlan = calculateNutritionPlan(femaleGain)
    expect(gainPlan.recommendedGoals.calories).toBeGreaterThan(gainPlan.tdee)

    const lowWeightLoss: UserProfile = {
      sex: 'feminino',
      age: 40,
      weightKg: 45,
      heightCm: 152,
      activityLevel: 'sedentario',
      objective: 'emagrecer',
    }
    const safePlan = calculateNutritionPlan(lowWeightLoss)
    expect(safePlan.recommendedGoals.calories).toBeGreaterThanOrEqual(1200)
  })

  it('classifies BMI boundaries accurately', () => {
    expect(getBmiCategory(17.9)).toBe('Abaixo do peso')
    expect(getBmiCategory(22.5)).toBe('Peso adequado')
    expect(getBmiCategory(27.0)).toBe('Sobrepeso')
    expect(getBmiCategory(32.0)).toBe('Obesidade grau I')
  })
})

describe('Date & Macro Utilities', () => {
  it('produces 7 consecutive local date keys ending today', () => {
    const keys = getRollingWeekKeys(0)
    expect(keys).toHaveLength(7)
    expect(keys[6]).toBe(toLocalDateKey(new Date()))
    expect(keys[5]).toBe(addDays(keys[6], -1))
  })

  it('sums food macros with clean rounding', () => {
    const totals = sumMacros([
      { id: '1', name: 'Frango', portion: '150g', grams: 150, calories: 239, protein: 46.5, carbs: 0, fat: 4.8 },
      { id: '2', name: 'Arroz', portion: '120g', grams: 120, calories: 154, protein: 3.1, carbs: 33.8, fat: 0.3 },
    ])
    expect(totals).toEqual({ calories: 393, protein: 49.6, carbs: 33.8, fat: 5.1 })
  })
})

describe('Offline Local Assistant', () => {
  const today = toLocalDateKey(new Date())
  const goals: DailyGoals = { calories: 2200, protein: 160, carbs: 240, fat: 65 }
  const profile: UserProfile = {
    name: 'Rafael',
    sex: 'masculino',
    age: 29,
    weightKg: 80,
    heightCm: 178,
    activityLevel: 'moderado',
    objective: 'emagrecer',
  }
  const sampleMeals: MealEntry[] = [
    {
      id: 'm1',
      date: today,
      timestamp: new Date().toISOString(),
      mealType: 'almoco',
      title: 'Arroz, feijão e frango grelhado',
      items: [
        { id: 'i1', name: 'Frango grelhado', portion: '150g', grams: 150, calories: 240, protein: 46, carbs: 0, fat: 5 },
        { id: 'i2', name: 'Arroz branco', portion: '120g', grams: 120, calories: 154, protein: 3, carbs: 34, fat: 0.3 },
      ],
      totalCalories: 394,
      totalProtein: 49,
      totalCarbs: 34,
      totalFat: 5.3,
      source: 'gemini',
    },
  ]

  it('answers "O que comi hoje?" accurately with totals and remaining protein', () => {
    const reply = answerLocally('O que comi hoje?', sampleMeals, goals, profile)
    expect(reply).toContain('Arroz, feijão e frango grelhado')
    expect(reply).toContain('394 / 2200 kcal')
    expect(reply).toContain('faltam 111g de proteína')
  })

  it('answers "Qual minha necessidade diária?" using user profile', () => {
    const reply = answerLocally('Qual minha necessidade diária?', sampleMeals, goals, profile)
    expect(reply).toContain('Rafael')
    expect(reply).toContain('IMC: 25.2')
    expect(reply).toContain('2.8 L por dia')
  })

  it('summarizes meals and totals cleanly', () => {
    expect(sumMeals(sampleMeals)).toEqual({ calories: 394, protein: 49, carbs: 34, fat: 5.3 })
  })
})

describe('Gemini Response Parsers', () => {
  it('skips thought parts and extracts final text from Gemini 4 / 3.8 responses', () => {
    const mockResp = {
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: 'Let me estimate the portion weight...' },
              { text: '{"mealTitle":"Ovos mexidos","items":[]}' },
            ],
          },
        },
      ],
    }
    expect(extractTextFromResponse(mockResp)).toBe('{"mealTitle":"Ovos mexidos","items":[]}')
  })

  it('parses raw JSON and markdown-fenced JSON cleanly', () => {
    expect(parseJsonLoose('{"ok":true}')).toEqual({ ok: true })
    expect(parseJsonLoose('```json\n{"mealTitle":"Salada"}\n```')).toEqual({
      mealTitle: 'Salada',
    })
  })

  it('formats helpful Portuguese error messages for API errors', () => {
    expect(
      parseGeminiError(400, JSON.stringify({ error: { message: 'API key not valid' } }))
    ).toContain('Chave da Gemini API inválida')
    expect(parseGeminiError(429, '{}')).toContain('Limite de requisições')
  })
})
