import {
  Camera,
  Droplets,
  KeyRound,
  MessageCircle,
  Plus,
  Sparkles,
  UserRound,
} from 'lucide-react'
import type { DailyGoals, MealEntry, UserProfile } from '../types/diet'
import { sumMeals } from '../utils/date'
import { calculateNutritionPlan, getObjectiveLabel } from '../utils/nutrition'
import { MealCard } from './MealCard'

interface TodayViewProps {
  todayKey: string
  meals: MealEntry[]
  goals: DailyGoals
  profile?: UserProfile
  hasApiKey: boolean
  onOpenCamera: () => void
  onOpenManual: () => void
  onAskWhatIAteToday: () => void
  onEditMeal: (meal: MealEntry) => void
  onDeleteMeal: (id: string) => void
  onGoToSettings: () => void
}

const RING_RADIUS = 51
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

export function TodayView({
  todayKey,
  meals,
  goals,
  profile,
  hasApiKey,
  onOpenCamera,
  onOpenManual,
  onAskWhatIAteToday,
  onEditMeal,
  onDeleteMeal,
  onGoToSettings,
}: TodayViewProps) {
  const todayMeals = meals
    .filter((m) => m.date === todayKey)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  const totals = sumMeals(todayMeals)
  const calProgress = Math.min(1, totals.calories / Math.max(1, goals.calories))
  const calRemaining = goals.calories - totals.calories
  const isOver = calRemaining < 0
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - calProgress)

  const proteinPct = Math.min(100, Math.round((totals.protein / Math.max(1, goals.protein)) * 100))
  const carbsPct = Math.min(100, Math.round((totals.carbs / Math.max(1, goals.carbs)) * 100))
  const fatPct = Math.min(100, Math.round((totals.fat / Math.max(1, goals.fat)) * 100))

  const plan = profile ? calculateNutritionPlan(profile) : null

  return (
    <>
      {!hasApiKey ? (
        <div className="sample-banner" role="status">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={15} color="var(--brand)" style={{ flexShrink: 0 }} />
            <span>
              Conecte sua <strong>chave gratuita do Google AI</strong> para analisar fotos de
              pratos.
            </span>
          </span>
          <button
            type="button"
            id="btn-setup-ai-banner"
            className="section-action"
            onClick={onGoToSettings}
          >
            Configurar
          </button>
        </div>
      ) : !profile ? (
        <div className="sample-banner" role="status">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserRound size={15} color="var(--brand)" style={{ flexShrink: 0 }} />
            <span>
              Informe <strong>peso e altura</strong> para calcular sua necessidade diária ideal.
            </span>
          </span>
          <button
            type="button"
            id="btn-setup-profile-banner"
            className="section-action"
            onClick={onGoToSettings}
          >
            Calcular
          </button>
        </div>
      ) : null}

      <section className="surface-card" aria-label="Resumo calórico de hoje">
        <div className="summary-hero">
          <div className="calorie-ring-wrap">
            <svg className="calorie-ring-svg" viewBox="0 0 120 120" aria-hidden="true">
              <circle className="calorie-ring-track" cx="60" cy="60" r={RING_RADIUS} />
              <circle
                className={`calorie-ring-progress ${isOver ? 'is-over' : ''}`}
                cx="60"
                cy="60"
                r={RING_RADIUS}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="calorie-ring-center">
              <span className="calorie-value tabular-nums">{totals.calories}</span>
              <span className="calorie-unit tabular-nums">de {goals.calories} kcal</span>
            </div>
          </div>

          <div className="summary-right">
            <div className="remaining-line tabular-nums">
              {isOver ? (
                <>
                  <strong>+{Math.abs(calRemaining)} kcal</strong> acima da meta diária
                </>
              ) : (
                <>
                  Restam <strong>{calRemaining} kcal</strong> para hoje
                </>
              )}
            </div>

            <div className="macro-bars">
              <div className="macro-row">
                <div className="macro-row-head">
                  <span className="macro-label">Proteína</span>
                  <span className="macro-nums tabular-nums">
                    <strong>{totals.protein}g</strong> / {goals.protein}g
                  </span>
                </div>
                <div className="macro-track">
                  <div className="macro-fill protein" style={{ width: `${proteinPct}%` }} />
                </div>
              </div>

              <div className="macro-row">
                <div className="macro-row-head">
                  <span className="macro-label">Carboidrato</span>
                  <span className="macro-nums tabular-nums">
                    <strong>{totals.carbs}g</strong> / {goals.carbs}g
                  </span>
                </div>
                <div className="macro-track">
                  <div className="macro-fill carbs" style={{ width: `${carbsPct}%` }} />
                </div>
              </div>

              <div className="macro-row">
                <div className="macro-row-head">
                  <span className="macro-label">Gordura</span>
                  <span className="macro-nums tabular-nums">
                    <strong>{totals.fat}g</strong> / {goals.fat}g
                  </span>
                </div>
                <div className="macro-track">
                  <div className="macro-fill fat" style={{ width: `${fatPct}%` }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {profile && plan && (
          <div className="today-profile-strip tabular-nums">
            <span>
              {profile.weightKg} kg · IMC {plan.bmi}
            </span>
            <span aria-hidden="true">·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Droplets size={12} color="var(--brand)" />
              {plan.waterLiters}L água/dia
            </span>
            <span aria-hidden="true">·</span>
            <span>{getObjectiveLabel(profile.objective)}</span>
          </div>
        )}
      </section>

      <button
        type="button"
        id="btn-ask-today-shortcut"
        className="ask-today-card"
        onClick={onAskWhatIAteToday}
      >
        <div className="ask-today-text">
          <span className="ask-today-title">“O que comi hoje?”</span>
          <span className="ask-today-sub">
            Ver resumo completo do dia e quanto falta de proteína
          </span>
        </div>
        <div className="ask-today-icon" aria-hidden="true">
          <MessageCircle size={20} />
        </div>
      </button>

      <section aria-label="Refeições de hoje">
        <div className="section-header">
          <h2 className="section-title">Refeições de hoje ({todayMeals.length})</h2>
          <button
            type="button"
            id="btn-add-manual-today"
            className="section-action"
            onClick={onOpenManual}
          >
            <Plus size={15} />
            Manual
          </button>
        </div>

        {todayMeals.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <Camera size={24} />
            </div>
            <h3>Nenhuma refeição registrada hoje</h3>
            <p>
              Tire uma foto do seu prato para a IA do Google identificar os alimentos e calcular
              calorias e proteínas automaticamente.
            </p>
            <button type="button" className="btn-primary" onClick={onOpenCamera}>
              <Sparkles size={16} />
              Fotografar meu prato
            </button>
          </div>
        ) : (
          <div className="meal-list">
            {todayMeals.map((meal) => (
              <MealCard
                key={meal.id}
                meal={meal}
                onEdit={onEditMeal}
                onDelete={onDeleteMeal}
              />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
