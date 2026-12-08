import { useCallback, useEffect, useState } from 'react'
import { AssistantView } from './components/AssistantView'
import { BottomNav } from './components/BottomNav'
import { CaptureModal } from './components/CaptureModal'
import { SettingsView } from './components/SettingsView'
import { TodayView } from './components/TodayView'
import { WeekView } from './components/WeekView'
import { generateSampleWeekMeals } from './data/brazilianFoods'
import {
  clearAllMeals,
  clearChatHistory,
  deleteMealById,
  deleteSampleMeals,
  getAllMeals,
  getChatHistory,
  hasInitializedApp,
  loadSettings,
  markAppInitialized,
  saveChatMessage,
  saveMeal,
  saveMealsBatch,
  saveSettings,
} from './services/db'
import { askGeminiDietAssistant } from './services/gemini'
import { answerLocally } from './services/localAssistant'
import type { AppSettings, ChatMessage, MealEntry, NavTab } from './types/diet'
import { createId, formatFullDatePtBr, toLocalDateKey } from './utils/date'

let initialSeedPromise: Promise<void> | null = null

async function ensureInitialSampleSeed(): Promise<void> {
  if (initialSeedPromise) return initialSeedPromise
  initialSeedPromise = (async () => {
    const existingMeals = await getAllMeals()
    // Clean up any non-deterministic duplicate samples if present from an earlier dev session
    const legacySamples = existingMeals.filter((m) => m.isSample && !m.id.startsWith('sample_'))
    if (legacySamples.length > 0) {
      await deleteSampleMeals()
      await saveMealsBatch(generateSampleWeekMeals())
      markAppInitialized()
      return
    }
    if (!hasInitializedApp() && existingMeals.length === 0) {
      await saveMealsBatch(generateSampleWeekMeals())
      markAppInitialized()
    } else if (!hasInitializedApp()) {
      markAppInitialized()
    }
  })()
  return initialSeedPromise
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('hoje')
  const [meals, setMeals] = useState<MealEntry[]>([])
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [loading, setLoading] = useState(true)
  const [assistantThinking, setAssistantThinking] = useState(false)

  const [todayKey] = useState(() => toLocalDateKey())
  const [captureOpen, setCaptureOpen] = useState(false)
  const [captureSessionKey, setCaptureSessionKey] = useState(0)
  const [captureMode, setCaptureMode] = useState<'photo' | 'manual'>('photo')
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null)

  const refreshMeals = useCallback(async () => {
    const all = await getAllMeals()
    setMeals(all)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [activeTab])

  useEffect(() => {
    let active = true
    async function bootstrap() {
      try {
        await ensureInitialSampleSeed()
        const [existingMeals, existingChat] = await Promise.all([
          getAllMeals(),
          getChatHistory(),
        ])
        if (active) {
          setMeals(existingMeals)
          setChatMessages(existingChat)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    bootstrap()
    return () => {
      active = false
    }
  }, [])

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next)
    saveSettings(next)
  }

  const handleSaveMeal = async (meal: MealEntry) => {
    await saveMeal(meal)
    await refreshMeals()
  }

  const handleDeleteMeal = async (id: string) => {
    await deleteMealById(id)
    await refreshMeals()
  }

  const handleClearSamples = async () => {
    await deleteSampleMeals()
    await refreshMeals()
  }

  const handleLoadSamples = async () => {
    const sampleMeals = generateSampleWeekMeals()
    await saveMealsBatch(sampleMeals)
    await refreshMeals()
  }

  const handleClearAllMeals = async () => {
    await clearAllMeals()
    await refreshMeals()
  }

  const handleSendQuestion = async (question: string) => {
    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      text: question,
      timestamp: new Date().toISOString(),
    }
    setChatMessages((prev) => [...prev, userMsg])
    await saveChatMessage(userMsg)

    setAssistantThinking(true)
    try {
      let answerText: string
      let mode: 'gemini' | 'local' = 'local'

      if (settings.geminiApiKey.trim()) {
        try {
          answerText = await askGeminiDietAssistant(
            question,
            meals,
            settings.goals,
            settings.geminiApiKey,
            settings.geminiModel
          )
          mode = 'gemini'
        } catch (err) {
          const fallback = answerLocally(question, meals, settings.goals)
          const errDetail = err instanceof Error ? err.message : 'erro de conexão'
          answerText = `${fallback}\n\n(Respondido offline porque a Gemini API retornou: ${errDetail})`
          mode = 'local'
        }
      } else {
        answerText = answerLocally(question, meals, settings.goals)
      }

      const assistantMsg: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        text: answerText,
        timestamp: new Date().toISOString(),
        mode,
      }
      setChatMessages((prev) => [...prev, assistantMsg])
      await saveChatMessage(assistantMsg)
    } finally {
      setAssistantThinking(false)
    }
  }

  const handleClearChat = async () => {
    await clearChatHistory()
    setChatMessages([])
  }

  const openPhotoCapture = () => {
    setEditingMeal(null)
    setCaptureMode('photo')
    setCaptureSessionKey((k) => k + 1)
    setCaptureOpen(true)
  }

  const openManualCapture = () => {
    setEditingMeal(null)
    setCaptureMode('manual')
    setCaptureSessionKey((k) => k + 1)
    setCaptureOpen(true)
  }

  const openEditMeal = (meal: MealEntry) => {
    setEditingMeal(meal)
    setCaptureMode('manual')
    setCaptureSessionKey((k) => k + 1)
    setCaptureOpen(true)
  }

  const handleAskWhatIAteToday = () => {
    setActiveTab('assistente')
    void handleSendQuestion('O que comi hoje?')
  }

  const hasSampleMeals = meals.some((m) => m.isSample)
  const hasApiKey = Boolean(settings.geminiApiKey.trim())
  const todayLabel = formatFullDatePtBr(todayKey)

  return (
    <div className="app-viewport">
      <div className="app-shell">
        <header className="app-header">
          <div className="brand-lockup">
            <img src="./icons/icon-192.png" alt="PratoCerto" className="brand-icon" />
            <div>
              <h1 className="brand-title">PratoCerto</h1>
              <p className="header-date">{todayLabel}</p>
            </div>
          </div>

          <button
            type="button"
            id="btn-header-ai-status"
            className={`ai-status-chip ${hasApiKey ? 'is-ready' : ''}`}
            onClick={() => setActiveTab('ajustes')}
          >
            <span className="status-dot" aria-hidden="true" />
            <span>{hasApiKey ? 'Gemini IA ativo' : 'Configurar IA'}</span>
          </button>
        </header>

        <main className="app-main">
          {loading ? (
            <div className="surface-card" style={{ textAlign: 'center', padding: '36px 18px' }}>
              <p className="field-hint">Carregando seu diário alimentar...</p>
            </div>
          ) : (
            <>
              {activeTab === 'hoje' && (
                <TodayView
                  todayKey={todayKey}
                  meals={meals}
                  goals={settings.goals}
                  hasSampleMeals={hasSampleMeals}
                  onOpenCamera={openPhotoCapture}
                  onOpenManual={openManualCapture}
                  onAskWhatIAteToday={handleAskWhatIAteToday}
                  onEditMeal={openEditMeal}
                  onDeleteMeal={handleDeleteMeal}
                  onClearSamples={handleClearSamples}
                />
              )}

              {activeTab === 'semana' && (
                <WeekView
                  todayKey={todayKey}
                  meals={meals}
                  goals={settings.goals}
                  onEditMeal={openEditMeal}
                  onDeleteMeal={handleDeleteMeal}
                />
              )}

              {activeTab === 'assistente' && (
                <AssistantView
                  messages={chatMessages}
                  meals={meals}
                  settings={settings}
                  isThinking={assistantThinking}
                  onSendQuestion={handleSendQuestion}
                  onClearChat={handleClearChat}
                  onGoToSettings={() => setActiveTab('ajustes')}
                />
              )}

              {activeTab === 'ajustes' && (
                <SettingsView
                  settings={settings}
                  totalMealsCount={meals.length}
                  hasSampleMeals={hasSampleMeals}
                  onSaveSettings={handleSaveSettings}
                  onLoadSampleData={handleLoadSamples}
                  onClearSamples={handleClearSamples}
                  onClearAllMeals={handleClearAllMeals}
                  onDataImported={refreshMeals}
                />
              )}
            </>
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenCamera={openPhotoCapture}
        />

        {captureOpen && (
          <CaptureModal
            key={captureSessionKey}
            initialMode={captureMode}
            editingMeal={editingMeal}
            settings={settings}
            onClose={() => setCaptureOpen(false)}
            onSaveMeal={handleSaveMeal}
            onGoToSettings={() => setActiveTab('ajustes')}
          />
        )}
      </div>
    </div>
  )
}

export default App
