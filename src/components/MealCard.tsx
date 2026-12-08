import { ChevronDown, Pencil, Trash2, Utensils } from 'lucide-react'
import { useState } from 'react'
import type { MealEntry } from '../types/diet'
import { formatTimePtBr, MEAL_TYPE_LABELS } from '../utils/date'

interface MealCardProps {
  meal: MealEntry
  onEdit?: (meal: MealEntry) => void
  onDelete: (id: string) => void
}

export function MealCard({ meal, onEdit, onDelete }: MealCardProps) {
  const [expanded, setExpanded] = useState(false)

  const sourceLabel =
    meal.source === 'gemini'
      ? 'Analisado com Gemini IA'
      : meal.source === 'demo'
        ? meal.isSample
          ? 'Refeição de exemplo'
          : 'Análise de demonstração'
        : 'Lançamento manual'

  return (
    <article className="meal-card" data-meal-id={meal.id}>
      <button
        type="button"
        className="meal-card-main"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {meal.photoDataUrl ? (
          <img src={meal.photoDataUrl} alt={meal.title} className="meal-thumb" />
        ) : (
          <div className="meal-thumb-fallback" aria-hidden="true">
            <Utensils size={24} />
          </div>
        )}

        <div className="meal-meta">
          <div className="meal-kicker">
            <span>{MEAL_TYPE_LABELS[meal.mealType]}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatTimePtBr(meal.timestamp)}</span>
          </div>
          <h3 className="meal-title">{meal.title}</h3>
          <div className="meal-macro-pills tabular-nums">
            <span className="macro-pill">{meal.totalCalories} kcal</span>
            <span className="macro-pill protein">{meal.totalProtein}g prot</span>
            <span className="macro-pill">{meal.totalCarbs}g carb</span>
          </div>
        </div>

        <ChevronDown
          size={18}
          className={`meal-chevron ${expanded ? 'is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="meal-details">
          {meal.notes && <p className="meal-note">{meal.notes}</p>}

          <ul className="food-breakdown">
            {meal.items.map((item) => (
              <li key={item.id} className="food-breakdown-row">
                <div>
                  <span className="food-breakdown-name">{item.name}</span>
                  <span className="food-breakdown-portion">
                    {item.portion} ({item.grams}g)
                  </span>
                </div>
                <span className="food-breakdown-nums tabular-nums">
                  {item.calories} kcal · {item.protein}g P
                </span>
              </li>
            ))}
          </ul>

          <div className="meal-card-footer">
            <span className="meal-source-tag">
              {sourceLabel} · {meal.totalFat}g gord
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              {onEdit && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onEdit(meal)}
                  aria-label={`Editar ${meal.title}`}
                >
                  <Pencil size={14} />
                  Editar
                </button>
              )}
              <button
                type="button"
                className="btn-ghost is-danger"
                onClick={() => onDelete(meal.id)}
                aria-label={`Excluir ${meal.title}`}
              >
                <Trash2 size={14} />
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  )
}
