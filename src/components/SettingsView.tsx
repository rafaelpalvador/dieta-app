import {
  CheckCircle2,
  ClipboardPaste,
  Database,
  Download,
  Droplets,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Target,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { GOAL_PRESETS } from '../data/brazilianFoods'
import { createBackupJson, restoreBackupJson } from '../services/db'
import {
  CURATED_GEMINI_MODELS,
  fetchAvailableGeminiModels,
  testGeminiConnection,
} from '../services/gemini'
import { readClipboardText } from '../utils/clipboard'
import type {
  ActivityLevel,
  AppSettings,
  BiologicalSex,
  DietObjective,
  GeminiModelOption,
  UserProfile,
} from '../types/diet'
import {
  ACTIVITY_OPTIONS,
  calculateNutritionPlan,
  OBJECTIVE_OPTIONS,
} from '../utils/nutrition'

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
  // Personal profile state
  const [name, setName] = useState(settings.profile?.name ?? '')
  const [sex, setSex] = useState<BiologicalSex>(settings.profile?.sex ?? 'masculino')
  const [age, setAge] = useState(String(settings.profile?.age ?? 28))
  const [weightKg, setWeightKg] = useState(
    settings.profile?.weightKg ? String(settings.profile.weightKg) : ''
  )
  const [heightCm, setHeightCm] = useState(
    settings.profile?.heightCm ? String(settings.profile.heightCm) : ''
  )
  const [targetWeightKg, setTargetWeightKg] = useState(
    settings.profile?.targetWeightKg ? String(settings.profile.targetWeightKg) : ''
  )
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    settings.profile?.activityLevel ?? 'moderado'
  )
  const [objective, setObjective] = useState<DietObjective>(
    settings.profile?.objective ?? 'emagrecer'
  )
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null)

  // Gemini API state
  const [apiKey, setApiKey] = useState(settings.geminiApiKey)
  const [model, setModel] = useState<string>(settings.geminiModel)
  const [modelOptions, setModelOptions] = useState<GeminiModelOption[]>(() => {
    if (CURATED_GEMINI_MODELS.some((m) => m.id === settings.geminiModel)) {
      return CURATED_GEMINI_MODELS
    }
    return [{ id: settings.geminiModel, label: settings.geminiModel }, ...CURATED_GEMINI_MODELS]
  })
  const [showKey, setShowKey] = useState(() => !settings.geminiApiKey)

  // Manual daily goals state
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

  const handlePasteApiKey = async () => {
    setApiFeedback(null)
    try {
      const pasted = await readClipboardText()
      if (!pasted) {
        setApiFeedback({
          kind: 'error',
          text: 'A área de transferência está vazia. Copie sua chave no Google AI Studio primeiro.',
        })
        return
      }
      setApiKey(pasted)
      setShowKey(true)
      setApiFeedback({
        kind: 'success',
        text: 'Chave colada! Agora toque em Testar ou Salvar chave.',
      })
    } catch (err) {
      setApiFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Segure o dedo no campo de texto e toque em Colar.',
      })
    }
  }

  const parsedWeight = Number(weightKg.replace(',', '.'))
  const parsedHeight = Number(heightCm.replace(',', '.'))
  const parsedAge = Number(age)
  const parsedTargetWeight = Number(targetWeightKg.replace(',', '.'))

  const isProfileValid =
    parsedWeight >= 30 &&
    parsedWeight <= 300 &&
    parsedHeight >= 120 &&
    parsedHeight <= 230 &&
    parsedAge >= 14 &&
    parsedAge <= 100

  const draftProfile: UserProfile | undefined = useMemo(() => {
    if (!isProfileValid) return undefined
    return {
      name: name.trim() || undefined,
      sex,
      age: Math.round(parsedAge),
      weightKg: Math.round(parsedWeight * 10) / 10,
      heightCm: Math.round(parsedHeight),
      targetWeightKg:
        parsedTargetWeight >= 30 && parsedTargetWeight <= 300
          ? Math.round(parsedTargetWeight * 10) / 10
          : undefined,
      activityLevel,
      objective,
    }
  }, [
    isProfileValid,
    name,
    sex,
    parsedAge,
    parsedWeight,
    parsedHeight,
    parsedTargetWeight,
    activityLevel,
    objective,
  ])

  const livePlan = useMemo(
    () => (draftProfile ? calculateNutritionPlan(draftProfile) : null),
    [draftProfile]
  )

  const buildNextSettings = (overrides?: Partial<AppSettings>): AppSettings => ({
    geminiApiKey: apiKey.trim(),
    geminiModel: model,
    goals: {
      calories: Math.max(800, Math.round(Number(calories) || settings.goals.calories)),
      protein: Math.max(30, Math.round(Number(protein) || settings.goals.protein)),
      carbs: Math.max(20, Math.round(Number(carbs) || settings.goals.carbs)),
      fat: Math.max(20, Math.round(Number(fat) || settings.goals.fat)),
    },
    profile: settings.profile,
    ...overrides,
  })

  const handleSaveProfileAndApply = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draftProfile || !livePlan) return
    const nextGoals = livePlan.recommendedGoals
    setCalories(String(nextGoals.calories))
    setProtein(String(nextGoals.protein))
    setCarbs(String(nextGoals.carbs))
    setFat(String(nextGoals.fat))
    onSaveSettings(buildNextSettings({ profile: draftProfile, goals: nextGoals }))
    setProfileFeedback(
      `Perfil salvo! Metas ajustadas para ${nextGoals.calories} kcal e ${nextGoals.protein}g de proteína.`
    )
    setTimeout(() => setProfileFeedback(null), 3500)
  }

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
        onSaveSettings(buildNextSettings({ geminiModel: live[0].id }))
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
      onSaveSettings(buildNextSettings({ geminiModel: result.modelUsed }))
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
    onSaveSettings(buildNextSettings({ goals: presetGoals }))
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
      const overrides: Partial<AppSettings> = {}
      if (result.goals) {
        setCalories(String(result.goals.calories))
        setProtein(String(result.goals.protein))
        setCarbs(String(result.goals.carbs))
        setFat(String(result.goals.fat))
        overrides.goals = result.goals
      }
      if (result.profile) {
        setName(result.profile.name ?? '')
        setSex(result.profile.sex)
        setAge(String(result.profile.age))
        setWeightKg(String(result.profile.weightKg))
        setHeightCm(String(result.profile.heightCm))
        setTargetWeightKg(
          result.profile.targetWeightKg ? String(result.profile.targetWeightKg) : ''
        )
        setActivityLevel(result.profile.activityLevel)
        setObjective(result.profile.objective)
        overrides.profile = result.profile
      }
      if (overrides.goals || overrides.profile) {
        onSaveSettings(buildNextSettings(overrides))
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
      <section className="surface-card" aria-label="Perfil pessoal e cálculo nutricional">
        <div className="section-header">
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <UserRound size={16} color="var(--brand)" />
            Seu Perfil & Necessidade Diária
          </h2>
        </div>

        <form className="form-stack" onSubmit={handleSaveProfileAndApply}>
          <p className="field-hint">
            Informe seus dados para calcular automaticamente gasto calórico (Mifflin-St Jeor), IMC,
            proteína ideal e água diária.
          </p>

          <div className="goals-grid">
            <div className="field-group">
              <label htmlFor="profile-name" className="field-label">
                Nome (opcional)
              </label>
              <input
                id="profile-name"
                type="text"
                className="text-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Rafael"
              />
            </div>

            <div className="field-group">
              <span className="field-label">Sexo biológico</span>
              <div className="segmented-two" role="radiogroup" aria-label="Sexo biológico">
                <button
                  type="button"
                  role="radio"
                  aria-checked={sex === 'masculino'}
                  className={`segmented-btn ${sex === 'masculino' ? 'is-active' : ''}`}
                  onClick={() => setSex('masculino')}
                >
                  Masc.
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={sex === 'feminino'}
                  className={`segmented-btn ${sex === 'feminino' ? 'is-active' : ''}`}
                  onClick={() => setSex('feminino')}
                >
                  Fem.
                </button>
              </div>
            </div>
          </div>

          <div className="goals-grid">
            <div className="field-group">
              <label htmlFor="profile-weight" className="field-label">
                Peso atual (kg)
              </label>
              <input
                id="profile-weight"
                type="number"
                inputMode="decimal"
                step="0.1"
                className="text-input tabular-nums"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="Ex: 78"
                min={30}
                max={300}
              />
            </div>

            <div className="field-group">
              <label htmlFor="profile-height" className="field-label">
                Altura (cm)
              </label>
              <input
                id="profile-height"
                type="number"
                inputMode="numeric"
                className="text-input tabular-nums"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="Ex: 175"
                min={120}
                max={230}
              />
            </div>

            <div className="field-group">
              <label htmlFor="profile-age" className="field-label">
                Idade (anos)
              </label>
              <input
                id="profile-age"
                type="number"
                inputMode="numeric"
                className="text-input tabular-nums"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Ex: 28"
                min={14}
                max={100}
              />
            </div>

            <div className="field-group">
              <label htmlFor="profile-target-weight" className="field-label">
                Peso alvo (kg)
              </label>
              <input
                id="profile-target-weight"
                type="number"
                inputMode="decimal"
                step="0.1"
                className="text-input tabular-nums"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
                placeholder="Opcional"
                min={30}
                max={300}
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="profile-activity" className="field-label">
              Nível de atividade física
            </label>
            <select
              id="profile-activity"
              className="select-input"
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
            >
              {ACTIVITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} — {opt.detail}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <span className="field-label">Objetivo</span>
            <div className="preset-row" role="radiogroup" aria-label="Objetivo da dieta">
              {OBJECTIVE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={objective === opt.value}
                  className={`preset-btn ${objective === opt.value ? 'is-selected' : ''}`}
                  onClick={() => setObjective(opt.value)}
                >
                  <span className="preset-btn-title">{opt.label}</span>
                  <span className="preset-btn-sub">{opt.detail}</span>
                </button>
              ))}
            </div>
          </div>

          {livePlan && (
            <div className="profile-plan-box" aria-live="polite">
              <div className="profile-plan-metrics tabular-nums">
                <div className="profile-metric-cell">
                  <span className="profile-metric-label">IMC</span>
                  <strong className="profile-metric-val">{livePlan.bmi}</strong>
                  <span className="profile-metric-sub">{livePlan.bmiCategory}</span>
                </div>
                <div className="profile-metric-cell">
                  <span className="profile-metric-label">Gasto diário</span>
                  <strong className="profile-metric-val">{livePlan.tdee}</strong>
                  <span className="profile-metric-sub">TMB {livePlan.bmr} kcal</span>
                </div>
                <div className="profile-metric-cell">
                  <span className="profile-metric-label">Água/dia</span>
                  <strong className="profile-metric-val">
                    <Droplets size={13} style={{ verticalAlign: 'middle', marginRight: 2 }} />
                    {livePlan.waterLiters}L
                  </strong>
                  <span className="profile-metric-sub">35 ml/kg</span>
                </div>
              </div>

              <div className="profile-plan-target tabular-nums">
                <span>Necessidade recomendada para seu objetivo:</span>
                <strong>
                  {livePlan.recommendedGoals.calories} kcal · {livePlan.recommendedGoals.protein}g P ·{' '}
                  {livePlan.recommendedGoals.carbs}g C · {livePlan.recommendedGoals.fat}g G
                </strong>
              </div>
            </div>
          )}

          {profileFeedback && (
            <div className="feedback-banner success" role="status">
              <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {profileFeedback}
            </div>
          )}

          <button
            type="submit"
            id="btn-save-profile"
            className="btn-primary"
            disabled={!isProfileValid}
          >
            Salvar perfil e aplicar metas
          </button>
        </form>
      </section>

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
                inputMode="text"
                className="text-input"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
              />
              <button
                type="button"
                id="btn-paste-api-key"
                className="btn-secondary"
                style={{ padding: '0 12px', minHeight: 44, flexShrink: 0 }}
                onClick={() => void handlePasteApiKey()}
                aria-label="Colar chave da área de transferência"
              >
                <ClipboardPaste size={16} />
                Colar
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 44, height: 44, flexShrink: 0 }}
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
            Ajuste fino das metas diárias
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
            Salvar metas manuais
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
            Todo o seu histórico, perfil e fotos ficam salvos localmente no aparelho — funciona
            mesmo sem internet.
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
