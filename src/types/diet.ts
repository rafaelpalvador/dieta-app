export type MealType = 'cafe' | 'almoco' | 'lanche' | 'jantar'

export interface FoodItem {
  id: string
  name: string
  portion: string
  grams: number
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface MealEntry {
  id: string
  /** Local date key in YYYY-MM-DD format */
  date: string
  /** ISO timestamp when logged */
  timestamp: string
  mealType: MealType
  title: string
  items: FoodItem[]
  totalCalories: number
  totalProtein: number
  totalCarbs: number
  totalFat: number
  photoDataUrl?: string
  notes?: string
  confidence?: 'alta' | 'media' | 'baixa'
  source: 'gemini' | 'manual'
  /** Legacy flag used only to clean up old v1.0.0 demo rows on upgrade */
  isSample?: boolean
}

export interface DailyGoals {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface GeminiModelOption {
  id: string
  label: string
}

export interface AppSettings {
  geminiApiKey: string
  geminiModel: string
  goals: DailyGoals
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  timestamp: string
  mode?: 'gemini' | 'local'
}

export interface PlateAnalysisResult {
  mealTitle: string
  mealType: MealType
  confidence: 'alta' | 'media' | 'baixa'
  notes: string
  items: FoodItem[]
  modelUsed: string
  source: 'gemini'
}

export type NavTab = 'hoje' | 'semana' | 'assistente' | 'ajustes'
