import {
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Target,
  Trash2,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { GOAL_PRESETS } from '../data/brazilianFoods'
import { createBackupJson, restoreBackupJson } from '../services/db'
import {
  CURATED_GEMINI_MODELS,
  fetchAvailableGeminiModels,
  testGeminiConnection,
} from '../services/gemini'
import type { AppSettings, GeminiModelOption } from '../types/diet'

interface SettingsViewProps {
  settings: AppSettings
  totalMealsCount: number
  onSaveSettings: (next: AppSettings) => void
  onClearAllMeals: () => Promise<void>
  onDataImported: () => Promise<void>
}

export function SettingsView({
  settings,
  totalMealsCount,
  onSaveSettings,
  onClearAllMeals,
  onDataImported,
}: SettingsViewProps) {
  const [apiKey, setApiKey] = useState(settings.geminiApiKey)
  const [model, setModel] = useState<string>(settings.geminiModel)
  const [modelOptions, setModelOptions] = useState<GeminiModelOption[]>(() => {
    if (CURATED_GEMINI_MODELS.some((m) => m.id === settings.geminiModel)) {
      return CURATED_GEMINI_MODELS
    }
    return [{ id: settings.geminiModel, label: settings.geminiModel }, ...CURATED_GEMINI_MODELS]
  })
  const [showKey, setShowKey] = useState(false)

  const [calories, setCalories] = useState(String(settings.goals.calories))
  const [protein, setProtein] = useState(String(settings.goals.protein))
  const [carbs, setCarbs] = useState(String(settings.goals.carbs))
  const [fat, setFat] = useState(String(settings.goals.fat))

  const [testing, setTesting] = useState(false)
  const [syncingModels, setSyncingModels] = useState(false)
  const [apiFeedback, setApiFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  )
  const [goalsFeedback, setGoalsFeedback] = useState<string | null>(null)
  const [dataFeedback, setDataFeedback] = useState<{
    kind: 'success' | 'error'
    text: string
  } | null>(null)

  const importInputRef = useRef<HTMLInputElement | null>(null)

  const buildNextSettings = (overrideModel?: string): AppSettings => ({
    geminiApiKey: apiKey.trim(),
    geminiModel: overrideModel || model,
    goals: {
      calories: Math.max(800, Math.round(Number(calories) || settings.goals.calories)),
      protein: Math.max(30, Math.round(Number(protein) || settings.goals.protein)),
      carbs: Math.max(20, Math.round(Number(carbs) || settings.goals.carbs)),
      fat: Math.max(20, Math.round(Number(fat) || settings.goals.fat)),
    },
  })

  const handleSaveApi = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveSettings(buildNextSettings())
    setApiFeedback({
      kind: 'success',
      text: apiKey.trim()
        ? `Chave salva neste aparelho com o modelo ${model}.`
        : 'Chave removida.',
    })
  }

  const handleSyncModels = async () => {
    if (!apiKey.trim() || syncingModels) return
    setSyncingModels(true)
    setApiFeedback(null)
    try {
      const live = await fetchAvailableGeminiModels(apiKey)
      setModelOptions(live)
      if (!live.some((m) => m.id === model) && live[0]) {
        setModel(live[0].id)
        onSaveSettings(buildNextSettings(live[0].id))
      }
      setApiFeedback({
        kind: 'success',
        text: `${live.length} modelos atualizados direto do Google AI Studio.`,
      })
    } catch (err) {
      setApiFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao buscar modelos do Google AI.',
      })
    } finally {
      setSyncingModels(false)
    }
  }

  const handleTestApi = async () => {
    setTesting(true)
    setApiFeedback(null)
    try {
      const result = await testGeminiConnection(apiKey, model)
      setModel(result.modelUsed)
      onSaveSettings(buildNextSettings(result.modelUsed))
      try {
        const live = await fetchAvailableGeminiModels(apiKey)
        setModelOptions(live)
      } catch {
        // Keep curated list if listing models fails
      }
      setApiFeedback({ kind: 'success', text: result.message })
    } catch (err) {
      setApiFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao testar a chave.',
      })
    } finally {
      setTesting(false)
    }
  }

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveSettings(buildNextSettings())
    setGoalsFeedback('Metas diárias atualizadas!')
    setTimeout(() => setGoalsFeedback(null), 2600)
  }

  const applyPreset = (presetGoals: AppSettings['goals']) => {
    setCalories(String(presetGoals.calories))
    setProtein(String(presetGoals.protein))
    setCarbs(String(presetGoals.carbs))
    setFat(String(presetGoals.fat))
    onSaveSettings({
      ...buildNextSettings(),
      goals: presetGoals,
    })
    setGoalsFeedback('Preset de metas aplicado!')
    setTimeout(() => setGoalsFeedback(null), 2400)
  }

  const handleExportBackup = async () => {
    try {
      const json = await createBackupJson(buildNextSettings())
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pratocerto-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      setDataFeedback({ kind: 'success', text: 'Backup JSON baixado com sucesso.' })
    } catch {
      setDataFeedback({ kind: 'error', text: 'Não foi possível exportar o backup.' })
    }
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const result = await restoreBackupJson(text)
      if (result.goals) {
        setCalories(String(result.goals.calories))
        setProtein(String(result.goals.protein))
        setCarbs(String(result.goals.carbs))
        setFat(String(result.goals.fat))
        onSaveSettings({ ...buildNextSettings(), goals: result.goals })
      }
      await onDataImported()
      setDataFeedback({
        kind: 'success',
        text: `${result.importedMeals} refeições importadas com sucesso.`,
      })
    } catch (err) {
      setDataFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Falha ao importar backup.',
      })
    } finally {
      e.target.value = ''
    }
  }

  return (
    <>
      <section className="surface-card" aria-label="Configuração da Gemini API">
        <div className="section-header">
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <KeyRound size={16} color="var(--brand)" />
            Google AI (Gemini 4 / 3.8)
          </h2>
        </div>

        <form className="form-stack" onSubmit={handleSaveApi}>
          <div className="field-group">
            <label htmlFor="gemini-api-key" className="field-label">
              Chave da API do Google AI Studio
            </label>
            <div className="input-with-btn">
              <input
                id="gemini-api-key"
                type={showKey ? 'text' : 'password'}
                className="text-input"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
              >
                {showKey ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <p className="field-hint">
              Sua chave fica salva <strong>somente no seu aparelho</strong> e vai direto para a API
              do Google. Crie uma chave gratuita em{' '}
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                aistudio.google.com/apikey
              </a>
              .
            </p>
          </div>

          <div className="field-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="gemini-model" className="field-label">
                Modelo Gemini
              </label>
              <button
                type="button"
                id="btn-sync-models"
                className="section-action"
                disabled={!apiKey.trim() || syncingModels}
                onClick={handleSyncModels}
                style={{ fontSize: '0.75rem' }}
              >
                <RefreshCw size={13} />
                {syncingModels ? 'Atualizando...' : 'Atualizar do Google AI'}
              </button>
            </div>
            <select
              id="gemini-model"
              className="select-input"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {modelOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="field-hint">
              Catálogo atualizado com Gemini 4 e 3.8 (
              <a href="https://aistudio.google.com/docs/models" target="_blank" rel="noreferrer">
                ver modelos no Google AI Studio
              </a>
              ).
            </p>
          </div>

          {apiFeedback && (
            <div className={`feedback-banner ${apiFeedback.kind}`} role="status">
              {apiFeedback.text}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" id="btn-save-api-key" className="btn-primary" style={{ flex: 1 }}>
              Salvar chave
            </button>
            <button
              type="button"
              id="btn-test-api-key"
              className="btn-secondary"
              disabled={!apiKey.trim() || testing}
              onClick={handleTestApi}
            >
              {testing ? 'Testando...' : 'Testar'}
            </button>
          </div>
        </form>
      </section>

      <section className="surface-card" aria-label="Metas nutricionais diárias">
        <div className="section-header">
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Target size={16} color="var(--brand)" />
            Metas diárias
          </h2>
        </div>

        <form className="form-stack" onSubmit={handleSaveGoals}>
          <div className="preset-row">
            {GOAL_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="preset-btn"
                onClick={() => applyPreset(p.goals)}
              >
                <span className="preset-btn-title">{p.label}</span>
                <span className="preset-btn-sub tabular-nums">
                  {p.goals.calories} · {p.goals.protein}g P
                </span>
              </button>
            ))}
          </div>

          <div className="goals-grid">
            <div className="field-group">
              <label htmlFor="goal-calories" className="field-label">
                Calorias (kcal)
              </label>
              <input
                id="goal-calories"
                type="number"
                inputMode="numeric"
                className="text-input tabular-nums"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                min={800}
                max={6000}
              />
            </div>

            <div className="field-group">
              <label htmlFor="goal-protein" className="field-label">
                Proteína (g)
              </label>
              <input
                id="goal-protein"
                type="number"
                inputMode="numeric"
                className="text-input tabular-nums"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                min={30}
                max={400}
              />
            </div>

            <div className="field-group">
              <label htmlFor="goal-carbs" className="field-label">
                Carboidrato (g)
              </label>
              <input
                id="goal-carbs"
                type="number"
                inputMode="numeric"
                className="text-input tabular-nums"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                min={20}
                max={700}
              />
            </div>

            <div className="field-group">
              <label htmlFor="goal-fat" className="field-label">
                Gordura (g)
              </label>
              <input
                id="goal-fat"
                type="number"
                inputMode="numeric"
                className="text-input tabular-nums"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                min={20}
                max={250}
              />
            </div>
          </div>

          {goalsFeedback && (
            <div className="feedback-banner success" role="status">
              <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {goalsFeedback}
            </div>
          )}

          <button type="submit" id="btn-save-goals" className="btn-primary">
            Salvar metas
          </button>
        </form>
      </section>

      <section className="surface-card" aria-label="Dados locais e backup">
        <div className="section-header">
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Database size={16} color="var(--brand)" />
            Dados locais ({totalMealsCount} refeições)
          </h2>
        </div>

        <div className="form-stack">
          <p className="field-hint">
            Todo o seu histórico e fotos ficam salvos localmente no aparelho — funciona mesmo sem
            internet.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              id="btn-export-backup"
              className="btn-secondary"
              onClick={handleExportBackup}
            >
              <Download size={16} />
              Exportar JSON
            </button>

            <button
              type="button"
              id="btn-import-backup"
              className="btn-secondary"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={16} />
              Importar JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={handleImportFile}
            />
          </div>

          {dataFeedback && (
            <div className={`feedback-banner ${dataFeedback.kind}`} role="status">
              {dataFeedback.text}
            </div>
          )}

          {totalMealsCount > 0 && (
            <div style={{ display: 'flex', paddingTop: 4 }}>
              <button
                type="button"
                id="btn-clear-all-meals"
                className="btn-ghost is-danger"
                onClick={() => {
                  if (window.confirm('Apagar todas as refeições salvas neste dispositivo?')) {
                    onClearAllMeals()
                  }
                }}
              >
                <Trash2 size={14} />
                Apagar tudo
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
