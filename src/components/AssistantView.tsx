import { Send, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { AppSettings, ChatMessage, MealEntry } from '../types/diet'
import { formatTimePtBr } from '../utils/date'

interface AssistantViewProps {
  messages: ChatMessage[]
  meals: MealEntry[]
  settings: AppSettings
  isThinking: boolean
  onSendQuestion: (question: string) => Promise<void>
  onClearChat: () => void
  onGoToSettings: () => void
}

const QUICK_QUESTIONS = [
  'O que comi hoje?',
  'Quanto falta de proteína hoje?',
  'Qual minha necessidade diária?',
  'Resumo da minha semana',
  'O que posso comer no jantar?',
  'O que comi ontem?',
]

export function AssistantView({
  messages,
  settings,
  isThinking,
  onSendQuestion,
  onClearChat,
  onGoToSettings,
}: AssistantViewProps) {
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const hasGemini = Boolean(settings.geminiApiKey.trim())

  useEffect(() => {
    const timer = window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [messages.length, isThinking])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed || isThinking) return
    setInput('')
    await onSendQuestion(trimmed)
  }

  return (
    <div className="assistant-container">
      <div className="surface-card" style={{ padding: '14px 16px' }}>
        <div className="section-header" style={{ marginBottom: 6 }}>
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={16} color="var(--brand)" />
            Assistente da sua dieta
          </h2>
          {messages.length > 0 && (
            <button
              type="button"
              id="btn-clear-chat"
              className="btn-ghost"
              onClick={onClearChat}
            >
              <Trash2 size={14} />
              Limpar
            </button>
          )}
        </div>
        <p className="field-hint">
          {hasGemini ? (
            <>
              Conectado ao <strong>{settings.geminiModel}</strong> com acesso direto ao seu histórico
              dos últimos 7 dias.
            </>
          ) : (
            <>
              Respondendo pelo <strong>motor local offline</strong> com seus registros reais.{' '}
              <button
                type="button"
                onClick={onGoToSettings}
                style={{ color: 'var(--brand)', fontWeight: 700, textDecoration: 'underline' }}
              >
                Conectar Gemini IA
              </button>{' '}
              para respostas ainda mais personalizadas.
            </>
          )}
        </p>
      </div>

      <div className="quick-prompts" role="group" aria-label="Perguntas rápidas">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            className="prompt-chip"
            disabled={isThinking}
            onClick={() => onSendQuestion(q)}
          >
            {q}
          </button>
        ))}
      </div>

      <div className="chat-feed" aria-live="polite">
        {messages.length === 0 && (
          <div className="chat-bubble assistant">
            Oi! Pode perguntar <strong>“O que comi hoje?”</strong>, quanto falta para bater sua
            meta de proteína ou como está sua semana — eu consulto direto suas refeições salvas.
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={`chat-bubble ${msg.role}`}>
            <div>{msg.text}</div>
            <div className="chat-bubble-meta tabular-nums">
              <span>{formatTimePtBr(msg.timestamp)}</span>
              {msg.role === 'assistant' && msg.mode && (
                <span>· {msg.mode === 'gemini' ? 'Gemini IA' : 'Local'}</span>
              )}
            </div>
          </div>
        ))}

        {isThinking && (
          <div className="chat-bubble assistant" aria-label="Consultando seu histórico">
            Consultando suas refeições...
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <form className="chat-composer" onSubmit={handleSubmit}>
        <label htmlFor="assistant-input" className="sr-only">
          Pergunte sobre sua dieta
        </label>
        <input
          id="assistant-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ex: O que comi hoje?"
          disabled={isThinking}
        />
        <button
          type="submit"
          id="btn-send-assistant"
          className="chat-send-btn"
          disabled={!input.trim() || isThinking}
          aria-label="Enviar pergunta"
        >
          <Send size={17} />
        </button>
      </form>
    </div>
  )
}
