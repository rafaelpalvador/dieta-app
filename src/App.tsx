import { useCallback, useEffect, useState } from 'react'
import { AssistantView } from './components/AssistantView'
import { BottomNav } from './components/BottomNav'
import { CaptureModal } from './components/CaptureModal'
import { SettingsView } from './components/SettingsView'
import { TodayView } from './components/TodayView'
import { WeekView } from './components/WeekView'
import {
  clearAllMeals,
  clearChatHistory,
  deleteMealById,
  getAllMeals,
  getChatHistory,
  loadSettings,
  purgeLegacySampleMeals,
  saveChatMessage,
  saveMeal,
  saveSettings,
} from './services/db'
import { askGeminiDietAssistant } from './services/gemini'
import { answerLocally } from './services/localAssistant'
import type { AppSettings, ChatMessage, MealEntry, NavTab } from './types/diet'
import { createId, formatFullDatePtBr, toLocalDateKey } from './utils/date'

let legacyCleanupPromise: Promise<void> | null = null

function ensureCleanStorage(): Promise<void> {
  if (!legacyCleanupPromise) {
    legacyCleanupPromise = purgeLegacySampleMeals()
  }
  return legacyCleanupPromise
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
    const updateKeyboardState = () => {
      const vv = window.visualViewport
      if (!vv) return
      const shrunk = window.innerHeight - vv.height > 140
      document.body.classList.toggle('keyboard-open', shrunk)
    }

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        window.setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, 220)
      }
    }

    const onFocusOut = () => {
      window.setTimeout(updateKeyboardState, 120)
    }

    window.visualViewport?.addEventListener('resize', updateKeyboardState)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      window.visualViewport?.removeEventListener('resize', updateKeyboardState)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.body.classList.remove('keyboard-open')
    }
  }, [])

  useEffect(() => {
    let active = true
    async function bootstrap() {
      try {
        await ensureCleanStorage()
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

  const handleQuickSaveApiKey = (apiKey: string, model?: string) => {
    const next: AppSettings = {
      ...settings,
      geminiApiKey: apiKey.trim(),
      geminiModel: model || settings.geminiModel,
    }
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
            settings.geminiModel,
            settings.profile
          )
          mode = 'gemini'
        } catch (err) {
          const fallback = answerLocally(question, meals, settings.goals, settings.profile)
          const errDetail = err instanceof Error ? err.message : 'erro de conexão'
          answerText = `${fallback}\n\n(Respondido offline porque a Gemini API retornou: ${errDetail})`
          mode = 'local'
        }
      } else {
        answerText = answerLocally(question, meals, settings.goals, settings.profile)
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

  const hasApiKey = Boolean(settings.geminiApiKey.trim())
  const todayLabel = formatFullDatePtBr(todayKey)
  const firstName = settings.profile?.name?.trim().split(/\s+/)[0]

  return (
    <div className="app-viewport">
      <div className="app-shell">
        <header className="app-header">
          <div className="brand-lockup">
            <img src="./icons/icon-192.png" alt="PratoCerto" className="brand-icon" />
            <div>
              <h1 className="brand-title">PratoCerto</h1>
              <p className="header-date">
                {firstName ? `${firstName} · ${todayLabel}` : todayLabel}
              </p>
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
                  profile={settings.profile}
                  hasApiKey={hasApiKey}
                  onOpenCamera={openPhotoCapture}
                  onOpenManual={openManualCapture}
                  onAskWhatIAteToday={handleAskWhatIAteToday}
                  onEditMeal={openEditMeal}
                  onDeleteMeal={handleDeleteMeal}
                  onGoToSettings={() => setActiveTab('ajustes')}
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
                  onSaveSettings={handleSaveSettings}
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
            onQuickSaveApiKey={handleQuickSaveApiKey}
          />
        )}
      </div>
    </div>
  )
}

export default App
