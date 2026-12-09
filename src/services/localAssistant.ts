import type { DailyGoals, MealEntry, UserProfile } from '../types/diet'
import {
  addDays,
  formatFullDatePtBr,
  formatTimePtBr,
  getRollingWeekKeys,
  MEAL_TYPE_LABELS,
  sumMeals,
  toLocalDateKey,
} from '../utils/date'
import {
  calculateNutritionPlan,
  getActivityLabel,
  getObjectiveLabel,
} from '../utils/nutrition'

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function formatDayBreakdown(dateKey: string, meals: MealEntry[], goals: DailyGoals): string {
  const dayMeals = meals
    .filter((m) => m.date === dateKey)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  const label = formatFullDatePtBr(dateKey)

  if (dayMeals.length === 0) {
    return `${label}: você ainda não registrou nenhuma refeição.\n\nToque no botão da câmera na barra inferior para fotografar seu prato ou lançar manualmente.`
  }

  const totals = sumMeals(dayMeals)
  const calRemaining = goals.calories - totals.calories
  const protRemaining = Math.round((goals.protein - totals.protein) * 10) / 10

  const lines: string[] = [`Resumo de ${label}:`, '']
  for (const meal of dayMeals) {
    const itemsPreview = meal.items.map((i) => `${i.name} (${i.portion})`).join(', ')
    lines.push(
      `• ${formatTimePtBr(meal.timestamp)} · ${MEAL_TYPE_LABELS[meal.mealType]} — ${meal.title}`
    )
    lines.push(
      `  ${meal.totalCalories} kcal · ${meal.totalProtein}g prot · ${meal.totalCarbs}g carb · ${meal.totalFat}g gord`
    )
    if (itemsPreview) {
      lines.push(`  Itens: ${itemsPreview}`)
    }
  }

  lines.push('')
  lines.push(
    `Total do dia: ${totals.calories} / ${goals.calories} kcal (${Math.round((totals.calories / Math.max(1, goals.calories)) * 100)}%)`
  )
  lines.push(
    `Macros: ${totals.protein}g proteína (meta ${goals.protein}g) · ${totals.carbs}g carbo · ${totals.fat}g gordura.`
  )

  if (dateKey === toLocalDateKey(new Date())) {
    const calMsg =
      calRemaining >= 0
        ? `Ainda restam ${calRemaining} kcal na sua meta de hoje`
        : `Você passou ${Math.abs(calRemaining)} kcal da meta de hoje`
    const protMsg =
      protRemaining > 0
        ? `e faltam ${protRemaining}g de proteína.`
        : `e já bateu sua meta de proteína!`
    lines.push(`${calMsg} ${protMsg}`)
  }

  return lines.join('\n')
}

export function answerLocally(
  question: string,
  meals: MealEntry[],
  goals: DailyGoals,
  profile?: UserProfile
): string {
  const q = normalizeText(question)
  const todayKey = toLocalDateKey(new Date())
  const yesterdayKey = addDays(todayKey, -1)

  // 0. Daily needs / profile / BMI / water
  if (
    q.includes('necessidade') ||
    q.includes('preciso comer') ||
    q.includes('imc') ||
    q.includes('tmb') ||
    q.includes('agua') ||
    q.includes('meu perfil')
  ) {
    if (!profile) {
      return `Suas metas atuais são ${goals.calories} kcal, ${goals.protein}g de proteína, ${goals.carbs}g de carboidrato e ${goals.fat}g de gordura.\n\nVá em Ajustes → Seu Perfil e informe seu peso, altura, idade e objetivo para eu calcular sua TMB, gasto calórico diário, IMC e meta exata automaticamente.`
    }
    const plan = calculateNutritionPlan(profile)
    return [
      `Seu plano nutricional${profile.name ? ` (${profile.name})` : ''}:`,
      '',
      `• Dados: ${profile.weightKg} kg · ${profile.heightCm} cm · ${profile.age} anos (${getActivityLabel(profile.activityLevel)})`,
      `• IMC: ${plan.bmi} (${plan.bmiCategory})`,
      `• Taxa Metabólica Basal (TMB): ${plan.bmr} kcal/dia`,
      `• Gasto calórico total (GET): ${plan.tdee} kcal/dia`,
      `• Objetivo (${getObjectiveLabel(profile.objective)}): ${goals.calories} kcal/dia`,
      `• Macros diários: ${goals.protein}g proteína · ${goals.carbs}g carboidrato · ${goals.fat}g gordura`,
      `• Água recomendada: ${plan.waterLiters} L por dia`,
    ].join('\n')
  }

  // 1. Yesterday
  if (q.includes('ontem')) {
    return formatDayBreakdown(yesterdayKey, meals, goals)
  }

  // 2. Weekly summary
  if (q.includes('semana') || q.includes('historico') || q.includes('media') || q.includes('ultimos 7')) {
    const weekKeys = getRollingWeekKeys(0)
    const weekMeals = meals.filter((m) => weekKeys.includes(m.date))
    if (weekMeals.length === 0) {
      return 'Você ainda não tem refeições registradas nos últimos 7 dias.'
    }

    const activeDays = weekKeys.filter((k) => weekMeals.some((m) => m.date === k))
    const totals = sumMeals(weekMeals)
    const avgCal = Math.round(totals.calories / Math.max(1, activeDays.length))
    const avgProt = Math.round((totals.protein / Math.max(1, activeDays.length)) * 10) / 10

    const dayLines = weekKeys.map((k) => {
      const dm = weekMeals.filter((m) => m.date === k)
      if (dm.length === 0) return `• ${formatFullDatePtBr(k)}: sem registros`
      const dt = sumMeals(dm)
      return `• ${formatFullDatePtBr(k)}: ${dt.calories} kcal · ${dt.protein}g prot (${dm.length} ${dm.length === 1 ? 'refeição' : 'refeições'})`
    })

    return [
      `Resumo dos últimos 7 dias (${activeDays.length} dias com registro):`,
      '',
      ...dayLines,
      '',
      `Média por dia registrado: ${avgCal} kcal e ${avgProt}g de proteína (metas: ${goals.calories} kcal / ${goals.protein}g).`,
    ].join('\n')
  }

  // 3. Remaining macros / protein / suggestions
  if (
    q.includes('falta') ||
    q.includes('resta') ||
    q.includes('posso comer') ||
    q.includes('sugest') ||
    q.includes('jantar') ||
    q.includes('proteina')
  ) {
    const todayMeals = meals.filter((m) => m.date === todayKey)
    const totals = sumMeals(todayMeals)
    const remCal = goals.calories - totals.calories
    const remProt = Math.round((goals.protein - totals.protein) * 10) / 10
    const remCarb = Math.round((goals.carbs - totals.carbs) * 10) / 10

    const lines = [
      `Saldo de hoje até agora (${totals.calories} kcal e ${totals.protein}g de proteína consumidos):`,
      '',
      remCal >= 0
        ? `• Calorias restantes: ${remCal} kcal (de ${goals.calories} kcal)`
        : `• Calorias: ${Math.abs(remCal)} kcal acima da meta de ${goals.calories} kcal`,
      remProt > 0
        ? `• Proteína restante: ${remProt}g (de ${goals.protein}g)`
        : `• Proteína: meta de ${goals.protein}g já batida!`,
      remCarb > 0
        ? `• Carboidrato restante: ${remCarb}g (de ${goals.carbs}g)`
        : `• Carboidrato: meta de ${goals.carbs}g atingida`,
    ]

    if (remCal > 180 && remProt > 15) {
      lines.push('')
      lines.push('Sugestões práticas que encaixam bem agora:')
      if (remCal >= 450 && remProt >= 35) {
        lines.push('• Filé de tilápia ou frango grelhado (160g) + batata doce (140g) + brócolis (~440 kcal, ~45g prot)')
      }
      if (remProt >= 20) {
        lines.push('• Iogurte natural (170g) + 1 scoop de whey + fruta (~265 kcal, ~31g prot)')
      }
      lines.push('• Omelete com 3 ovos + queijo minas + salada verde (~360 kcal, ~27g prot)')
    }

    return lines.join('\n')
  }

  // 4. Highest calorie meal
  if (q.includes('mais calor') || q.includes('maior refeicao')) {
    const weekKeys = getRollingWeekKeys(0)
    const weekMeals = meals.filter((m) => weekKeys.includes(m.date))
    if (weekMeals.length === 0) return 'Ainda não há refeições registradas nesta semana.'
    const top = [...weekMeals].sort((a, b) => b.totalCalories - a.totalCalories)[0]
    return `Sua refeição mais calórica dos últimos 7 dias foi:\n\n• ${top.title}\n• ${formatFullDatePtBr(top.date)} às ${formatTimePtBr(top.timestamp)}\n• ${top.totalCalories} kcal · ${top.totalProtein}g proteína · ${top.totalCarbs}g carbo · ${top.totalFat}g gordura.`
  }

  // 5. Search for a specific food in the last 7 days
  const foodSearchMatch = q.match(/comi\s+([a-z0-9\s]{3,24})\??$/)
  if (
    foodSearchMatch &&
    !['hoje', 'ontem', 'essa semana', 'esta semana', 'agora'].includes(foodSearchMatch[1].trim())
  ) {
    const term = foodSearchMatch[1].trim()
    const weekKeys = getRollingWeekKeys(0)
    const matches = meals.filter(
      (m) =>
        weekKeys.includes(m.date) &&
        (normalizeText(m.title).includes(term) ||
          m.items.some((it) => normalizeText(it.name).includes(term)))
    )
    if (matches.length === 0) {
      return `Não encontrei "${term}" nas suas refeições dos últimos 7 dias.`
    }
    const list = matches.map(
      (m) => `• ${formatFullDatePtBr(m.date)} (${MEAL_TYPE_LABELS[m.mealType]}): ${m.title} — ${m.totalCalories} kcal`
    )
    return `Encontrei "${term}" em ${matches.length} ${matches.length === 1 ? 'refeição' : 'refeições'} nos últimos 7 dias:\n\n${list.join('\n')}`
  }

  // 6. Default: "O que comi hoje?"
  return formatDayBreakdown(todayKey, meals, goals)
}
