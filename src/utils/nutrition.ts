import type {
  ActivityLevel,
  DietObjective,
  NutritionPlan,
  UserProfile,
} from '../types/diet'

export const ACTIVITY_OPTIONS: Array<{
  value: ActivityLevel
  label: string
  detail: string
  factor: number
}> = [
  { value: 'sedentario', label: 'Sedentário', detail: 'Pouco ou nenhum exercício', factor: 1.2 },
  { value: 'leve', label: 'Leve', detail: 'Treino leve 1–3x/semana', factor: 1.375 },
  { value: 'moderado', label: 'Moderado', detail: 'Treino moderado 3–5x/semana', factor: 1.55 },
  { value: 'intenso', label: 'Intenso', detail: 'Treino pesado 6–7x/semana', factor: 1.725 },
  { value: 'muito_intenso', label: 'Atleta / Muito intenso', detail: 'Treino 2x/dia ou trabalho físico', factor: 1.9 },
]

export const OBJECTIVE_OPTIONS: Array<{
  value: DietObjective
  label: string
  detail: string
}> = [
  { value: 'emagrecer', label: 'Emagrecer', detail: 'Déficit sustentável (~18%)' },
  { value: 'manter', label: 'Manter peso', detail: 'Equilíbrio calórico' },
  { value: 'ganhar', label: 'Ganhar massa', detail: 'Superávit limpo (+12%)' },
]

export function getBmiCategory(bmi: number): string {
  if (bmi < 18.5) return 'Abaixo do peso'
  if (bmi < 25) return 'Peso adequado'
  if (bmi < 30) return 'Sobrepeso'
  if (bmi < 35) return 'Obesidade grau I'
  if (bmi < 40) return 'Obesidade grau II'
  return 'Obesidade grau III'
}

export function getActivityLabel(level: ActivityLevel): string {
  return ACTIVITY_OPTIONS.find((a) => a.value === level)?.label || 'Moderado'
}

export function getObjectiveLabel(obj: DietObjective): string {
  return OBJECTIVE_OPTIONS.find((o) => o.value === obj)?.label || 'Manter peso'
}

/**
 * Calculates BMI, BMR (Mifflin-St Jeor), TDEE, daily water recommendation (35 ml/kg),
 * and evidence-based daily calories & macro targets.
 */
export function calculateNutritionPlan(profile: UserProfile): NutritionPlan {
  const weight = Math.max(30, Math.min(300, Number(profile.weightKg) || 70))
  const height = Math.max(120, Math.min(230, Number(profile.heightCm) || 170))
  const age = Math.max(14, Math.min(100, Number(profile.age) || 30))

  const heightM = height / 100
  const bmi = Math.round((weight / (heightM * heightM)) * 10) / 10
  const bmiCategory = getBmiCategory(bmi)

  // Mifflin-St Jeor BMR
  const bmrRaw =
    profile.sex === 'masculino'
      ? 10 * weight + 6.25 * height - 5 * age + 5
      : 10 * weight + 6.25 * height - 5 * age - 161
  const bmr = Math.round(bmrRaw)

  const activityFactor =
    ACTIVITY_OPTIONS.find((a) => a.value === profile.activityLevel)?.factor ?? 1.55
  const tdee = Math.round(bmr * activityFactor)

  const minSafeCalories = profile.sex === 'masculino' ? 1400 : 1200

  let targetCalories = tdee
  if (profile.objective === 'emagrecer') {
    const deficit = Math.min(550, Math.max(300, Math.round(tdee * 0.18)))
    targetCalories = Math.max(minSafeCalories, tdee - deficit)
  } else if (profile.objective === 'ganhar') {
    const surplus = Math.min(450, Math.max(220, Math.round(tdee * 0.12)))
    targetCalories = tdee + surplus
  }

  // Round calories nicely to nearest 10
  targetCalories = Math.round(targetCalories / 10) * 10

  // Reference weight for protein avoids extreme values at high BMI
  const idealMaxWeight = 25 * heightM * heightM
  const proteinRefWeight = bmi > 30 ? Math.min(weight, idealMaxWeight + (weight - idealMaxWeight) * 0.4) : weight

  const proteinPerKg = profile.objective === 'manter' ? 1.8 : 2.0
  const protein = Math.round(Math.max(60, Math.min(240, proteinRefWeight * proteinPerKg)))

  const fat = Math.round(Math.max(40, Math.min(110, proteinRefWeight * 0.8)))

  const remainingCals = targetCalories - protein * 4 - fat * 9
  const carbs = Math.max(50, Math.round(remainingCals / 4))

  // Water recommendation: 35 ml/kg
  const waterLiters = Math.round(((weight * 35) / 1000) * 10) / 10

  return {
    bmi,
    bmiCategory,
    bmr,
    tdee,
    waterLiters,
    recommendedGoals: {
      calories: targetCalories,
      protein,
      carbs,
      fat,
    },
  }
}
