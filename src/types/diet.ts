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
  source: 'gemini' | 'demo' | 'manual'
  isSample?: boolean
}

export interface DailyGoals {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export type GeminiModelId = 'gemini-2.5-flash' | 'gemini-2.0-flash' | 'gemini-2.5-pro'

export interface AppSettings {
  geminiApiKey: string
  geminiModel: GeminiModelId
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
  source: 'gemini' | 'demo'
}

export type NavTab = 'hoje' | 'semana' | 'assistente' | 'ajustes'
