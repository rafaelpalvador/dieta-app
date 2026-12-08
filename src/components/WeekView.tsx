import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { DailyGoals, MealEntry } from '../types/diet'
import {
  formatDayNumber,
  formatFullDatePtBr,
  formatWeekdayShort,
  formatWeekRangeLabel,
  getRollingWeekKeys,
  sumMeals,
} from '../utils/date'
import { MealCard } from './MealCard'

interface WeekViewProps {
  todayKey: string
  meals: MealEntry[]
  goals: DailyGoals
  onEditMeal: (meal: MealEntry) => void
  onDeleteMeal: (id: string) => void
}

type ChartMetric = 'calories' | 'protein'

export function WeekView({ todayKey, meals, goals, onEditMeal, onDeleteMeal }: WeekViewProps) {
  const [weekOffset, setWeekOffset] = useState(0)
  const [metric, setMetric] = useState<ChartMetric>('calories')

  const weekKeys = useMemo(() => getRollingWeekKeys(weekOffset), [weekOffset])

  const [selectedDay, setSelectedDay] = useState<string>(todayKey)
  const activeDay = weekKeys.includes(selectedDay) ? selectedDay : weekKeys[weekKeys.length - 1]

  const dayData = useMemo(() => {
    return weekKeys.map((dateKey) => {
      const dayMeals = meals
        .filter((m) => m.date === dateKey)
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      const totals = sumMeals(dayMeals)
      return { dateKey, meals: dayMeals, totals }
    })
  }, [meals, weekKeys])

  const activeDays = dayData.filter((d) => d.meals.length > 0)
  const totalWeekCalories = activeDays.reduce((s, d) => s + d.totals.calories, 0)
  const totalWeekProtein = activeDays.reduce((s, d) => s + d.totals.protein, 0)
  const avgCalories = activeDays.length ? Math.round(totalWeekCalories / activeDays.length) : 0
  const avgProtein = activeDays.length
    ? Math.round((totalWeekProtein / activeDays.length) * 10) / 10
    : 0

  const goalValue = metric === 'calories' ? goals.calories : goals.protein
  const maxDayValue = Math.max(
    goalValue * 1.15,
    ...dayData.map((d) => (metric === 'calories' ? d.totals.calories : d.totals.protein)),
    100
  )
  const goalLineBottomPct = Math.min(92, Math.max(12, Math.round((goalValue / maxDayValue) * 100)))

  const selectedDayInfo = dayData.find((d) => d.dateKey === activeDay) || dayData[dayData.length - 1]

  return (
    <>
      <section className="surface-card" aria-label="Histórico nutricional da semana">
        <div className="week-nav">
          <div>
            <div className="week-range-label">{formatWeekRangeLabel(weekKeys)}</div>
            <div className="header-date">
              {weekOffset === 0 ? 'Últimos 7 dias' : `${Math.abs(weekOffset)} semana(s) atrás`}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              id="btn-week-prev"
              className="icon-btn"
              onClick={() => setWeekOffset((v) => v - 1)}
              aria-label="Semana anterior"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              id="btn-week-next"
              className="icon-btn"
              disabled={weekOffset >= 0}
              onClick={() => setWeekOffset((v) => Math.min(0, v + 1))}
              aria-label="Próxima semana"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="metric-toggle" role="tablist" aria-label="Métrica do gráfico">
            <button
              type="button"
              role="tab"
              aria-selected={metric === 'calories'}
              className={metric === 'calories' ? 'is-active' : ''}
              onClick={() => setMetric('calories')}
            >
              Calorias
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={metric === 'protein'}
              className={metric === 'protein' ? 'is-active' : ''}
              onClick={() => setMetric('protein')}
            >
              Proteína
            </button>
          </div>
          <span className="header-date tabular-nums">
            Meta: {goalValue} {metric === 'calories' ? 'kcal' : 'g'}
          </span>
        </div>

        <div className="chart-block" role="group" aria-label="Gráfico dos últimos 7 dias">
          <div className="chart-values-row tabular-nums">
            {dayData.map((day) => {
              const value = metric === 'calories' ? day.totals.calories : day.totals.protein
              const isSelected = day.dateKey === activeDay
              return (
                <span
                  key={day.dateKey}
                  className={`chart-bar-value ${isSelected ? 'is-selected' : ''}`}
                >
                  {value > 0 ? (metric === 'calories' ? Math.round(value) : `${Math.round(value)}g`) : '—'}
                </span>
              )
            })}
          </div>

          <div className="chart-bars-stage">
            <div
              className="chart-goal-line"
              style={{ bottom: `${goalLineBottomPct}%` }}
              aria-hidden="true"
            />
            {dayData.map((day) => {
              const value = metric === 'calories' ? day.totals.calories : day.totals.protein
              const heightPct = value > 0 ? Math.max(6, Math.round((value / maxDayValue) * 100)) : 3
              const isSelected = day.dateKey === activeDay
              return (
                <div key={day.dateKey} className={`chart-bar-track ${isSelected ? 'is-selected' : ''}`}>
                  <div
                    className={`chart-bar ${metric === 'protein' ? 'metric-protein' : ''}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              )
            })}
          </div>

          <div className="chart-days-row">
            {dayData.map((day) => {
              const isSelected = day.dateKey === activeDay
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  className={`chart-day-btn ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setSelectedDay(day.dateKey)}
                  aria-pressed={isSelected}
                  aria-label={`Ver refeições de ${formatFullDatePtBr(day.dateKey)}`}
                >
                  <span>{formatWeekdayShort(day.dateKey)}</span>
                  <span className="chart-day-num tabular-nums">{formatDayNumber(day.dateKey)}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="week-stats-row tabular-nums">
          <div className="week-stat">
            <div className="week-stat-label">Média kcal/dia</div>
            <div className="week-stat-value">{avgCalories}</div>
          </div>
          <div className="week-stat">
            <div className="week-stat-label">Média prot/dia</div>
            <div className="week-stat-value">{avgProtein}g</div>
          </div>
          <div className="week-stat">
            <div className="week-stat-label">Dias ativos</div>
            <div className="week-stat-value">{activeDays.length}/7</div>
          </div>
        </div>
      </section>

      <section aria-label="Refeições do dia selecionado">
        <div className="section-header">
          <h2 className="section-title">{formatFullDatePtBr(selectedDayInfo.dateKey)}</h2>
          <span className="header-date tabular-nums">
            {selectedDayInfo.totals.calories} kcal · {selectedDayInfo.totals.protein}g prot
          </span>
        </div>

        {selectedDayInfo.meals.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <CalendarDays size={22} />
            </div>
            <h3>Sem registros neste dia</h3>
            <p>Toque em outro dia da semana no gráfico acima para inspecionar o que você comeu.</p>
          </div>
        ) : (
          <div className="meal-list">
            {selectedDayInfo.meals.map((meal) => (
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
