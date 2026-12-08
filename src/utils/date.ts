import type { FoodItem, MealEntry, MealType } from '../types/diet'

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  cafe: 'Café da manhã',
  almoco: 'Almoço',
  lanche: 'Lanche',
  jantar: 'Jantar',
}

export const MEAL_TYPE_ORDER: MealType[] = ['cafe', 'almoco', 'lanche', 'jantar']

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, m - 1, d, 12, 0, 0)
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseLocalDateKey(dateKey)
  d.setDate(d.getDate() + delta)
  return toLocalDateKey(d)
}

/**
 * Returns 7 consecutive local date keys ending on today (or shifted by weekOffset * 7 days).
 * weekOffset = 0 -> last 7 days ending today.
 */
export function getRollingWeekKeys(weekOffset = 0): string[] {
  const todayKey = toLocalDateKey(new Date())
  const endKey = addDays(todayKey, weekOffset * 7)
  const keys: string[] = []
  for (let i = 6; i >= 0; i--) {
    keys.push(addDays(endKey, -i))
  }
  return keys
}

export function formatWeekdayShort(dateKey: string): string {
  const d = parseLocalDateKey(dateKey)
  return d
    .toLocaleDateString('pt-BR', { weekday: 'short' })
    .replace('.', '')
    .slice(0, 3)
}

export function formatDayNumber(dateKey: string): string {
  const d = parseLocalDateKey(dateKey)
  return String(d.getDate())
}

export function formatFullDatePtBr(dateKey: string): string {
  const today = toLocalDateKey(new Date())
  const yesterday = addDays(today, -1)
  const d = parseLocalDateKey(dateKey)
  const formatted = d.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const capitalized = formatted.charAt(0).toUpperCase() + formatted.slice(1)
  if (dateKey === today) return `Hoje, ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}`
  if (dateKey === yesterday) return `Ontem, ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}`
  return capitalized
}

export function formatWeekRangeLabel(keys: string[]): string {
  if (keys.length === 0) return ''
  const start = parseLocalDateKey(keys[0])
  const end = parseLocalDateKey(keys[keys.length - 1])
  const fmt = (d: Date) =>
    d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')
  return `${fmt(start)} – ${fmt(end)}`
}

export function formatTimePtBr(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

export function guessMealTypeByHour(date: Date = new Date()): MealType {
  const h = date.getHours()
  if (h < 10) return 'cafe'
  if (h < 15) return 'almoco'
  if (h < 18) return 'lanche'
  return 'jantar'
}

export function sumMacros(items: FoodItem[]) {
  return items.reduce(
    (acc, item) => ({
      calories: Math.round(acc.calories + (Number(item.calories) || 0)),
      protein: Math.round((acc.protein + (Number(item.protein) || 0)) * 10) / 10,
      carbs: Math.round((acc.carbs + (Number(item.carbs) || 0)) * 10) / 10,
      fat: Math.round((acc.fat + (Number(item.fat) || 0)) * 10) / 10,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )
}

export function sumMeals(meals: MealEntry[]) {
  return meals.reduce(
    (acc, meal) => ({
      calories: Math.round(acc.calories + meal.totalCalories),
      protein: Math.round((acc.protein + meal.totalProtein) * 10) / 10,
      carbs: Math.round((acc.carbs + meal.totalCarbs) * 10) / 10,
      fat: Math.round((acc.fat + meal.totalFat) * 10) / 10,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}
