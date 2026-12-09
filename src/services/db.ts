import type { AppSettings, ChatMessage, MealEntry } from '../types/diet'

const DB_NAME = 'pratocerto-db'
const DB_VERSION = 1
const MEALS_STORE = 'meals'
const CHAT_STORE = 'chat'
const SETTINGS_KEY = 'pratocerto:settings:v1'

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen'

const DEPRECATED_MODELS = new Set([
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.7-flash',
  'gemini-4-argon',
])

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  geminiModel: DEFAULT_GEMINI_MODEL,
  goals: {
    calories: 2000,
    protein: 145,
    carbs: 215,
    fat: 62,
  },
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(MEALS_STORE)) {
        const mealStore = db.createObjectStore(MEALS_STORE, { keyPath: 'id' })
        mealStore.createIndex('by_date', 'date', { unique: false })
        mealStore.createIndex('by_timestamp', 'timestamp', { unique: false })
      }
      if (!db.objectStoreNames.contains(CHAT_STORE)) {
        const chatStore = db.createObjectStore(CHAT_STORE, { keyPath: 'id' })
        chatStore.createIndex('by_timestamp', 'timestamp', { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Erro ao abrir banco local.'))
  })
}

async function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode)
    const store = tx.objectStore(storeName)
    const req = operation(store)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    tx.oncomplete = () => db.close()
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}

export async function getAllMeals(): Promise<MealEntry[]> {
  const rows = await runTx<MealEntry[]>(MEALS_STORE, 'readonly', (store) => store.getAll())
  return rows.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
}

export async function saveMeal(meal: MealEntry): Promise<void> {
  await runTx(MEALS_STORE, 'readwrite', (store) => store.put(meal))
}

export async function saveMealsBatch(meals: MealEntry[]): Promise<void> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEALS_STORE, 'readwrite')
    const store = tx.objectStore(MEALS_STORE)
    for (const meal of meals) {
      store.put(meal)
    }
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}

export async function deleteMealById(id: string): Promise<void> {
  await runTx(MEALS_STORE, 'readwrite', (store) => store.delete(id))
}

/** Removes legacy v1.0.0 demo meals automatically when upgrading. */
export async function purgeLegacySampleMeals(): Promise<void> {
  const all = await getAllMeals()
  const samples = all.filter((m) => m.isSample)
  if (samples.length === 0) return

  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEALS_STORE, 'readwrite')
    const store = tx.objectStore(MEALS_STORE)
    for (const meal of samples) {
      store.delete(meal.id)
    }
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}

export async function clearAllMeals(): Promise<void> {
  await runTx(MEALS_STORE, 'readwrite', (store) => store.clear())
}

export async function getChatHistory(): Promise<ChatMessage[]> {
  const rows = await runTx<ChatMessage[]>(CHAT_STORE, 'readonly', (store) => store.getAll())
  return rows.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
}

export async function saveChatMessage(msg: ChatMessage): Promise<void> {
  await runTx(CHAT_STORE, 'readwrite', (store) => store.put(msg))
}

export async function clearChatHistory(): Promise<void> {
  await runTx(CHAT_STORE, 'readwrite', (store) => store.clear())
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    const rawModel = typeof parsed.geminiModel === 'string' ? parsed.geminiModel.trim() : ''
    const migratedModel =
      !rawModel || DEPRECATED_MODELS.has(rawModel) ? DEFAULT_GEMINI_MODEL : rawModel

    const rawProfile = parsed.profile
    const validProfile =
      rawProfile &&
      Number(rawProfile.weightKg) > 0 &&
      Number(rawProfile.heightCm) > 0 &&
      Number(rawProfile.age) > 0
        ? {
            name: typeof rawProfile.name === 'string' ? rawProfile.name : undefined,
            sex: rawProfile.sex === 'feminino' ? ('feminino' as const) : ('masculino' as const),
            age: Number(rawProfile.age),
            weightKg: Number(rawProfile.weightKg),
            heightCm: Number(rawProfile.heightCm),
            targetWeightKg:
              Number(rawProfile.targetWeightKg) > 0 ? Number(rawProfile.targetWeightKg) : undefined,
            activityLevel: rawProfile.activityLevel || 'moderado',
            objective: rawProfile.objective || 'manter',
          }
        : undefined

    return {
      geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
      geminiModel: migratedModel,
      goals: {
        calories: Number(parsed.goals?.calories) || DEFAULT_SETTINGS.goals.calories,
        protein: Number(parsed.goals?.protein) || DEFAULT_SETTINGS.goals.protein,
        carbs: Number(parsed.goals?.carbs) || DEFAULT_SETTINGS.goals.carbs,
        fat: Number(parsed.goals?.fat) || DEFAULT_SETTINGS.goals.fat,
      },
      profile: validProfile,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

export interface DietBackupPayload {
  version: 1
  exportedAt: string
  goals: AppSettings['goals']
  profile?: AppSettings['profile']
  meals: MealEntry[]
}

export async function createBackupJson(settings: AppSettings): Promise<string> {
  const meals = await getAllMeals()
  const payload: DietBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    goals: settings.goals,
    profile: settings.profile,
    meals,
  }
  return JSON.stringify(payload, null, 2)
}

export async function restoreBackupJson(
  jsonText: string
): Promise<{ importedMeals: number; goals?: AppSettings['goals']; profile?: AppSettings['profile'] }> {
  const parsed = JSON.parse(jsonText) as Partial<DietBackupPayload>
  if (!parsed || !Array.isArray(parsed.meals)) {
    throw new Error('Arquivo de backup inválido: lista de refeições não encontrada.')
  }
  const validMeals = parsed.meals.filter(
    (m): m is MealEntry =>
      Boolean(m && typeof m.id === 'string' && typeof m.date === 'string' && Array.isArray(m.items))
  )
  await saveMealsBatch(validMeals)
  return {
    importedMeals: validMeals.length,
    goals: parsed.goals,
    profile: parsed.profile,
  }
}
