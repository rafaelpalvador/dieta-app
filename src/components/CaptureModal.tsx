import { Camera as NativeCamera, CameraResultType, CameraSource } from '@capacitor/camera'
import { Capacitor } from '@capacitor/core'
import {
  Camera,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { QUICK_BRAZILIAN_FOODS, SAMPLE_PLATES } from '../data/brazilianFoods'
import { analyzePlatePhoto, simulateDemoPlateAnalysis } from '../services/gemini'
import type { AppSettings, FoodItem, MealEntry, MealType } from '../types/diet'
import {
  createId,
  guessMealTypeByHour,
  MEAL_TYPE_LABELS,
  MEAL_TYPE_ORDER,
  sumMacros,
  toLocalDateKey,
} from '../utils/date'
import {
  preparePlateImageFromDataUrl,
  preparePlateImageFromFile,
  preparePlateImageFromUrl,
} from '../utils/image'

interface CaptureModalProps {
  initialMode: 'photo' | 'manual'
  editingMeal: MealEntry | null
  settings: AppSettings
  onClose: () => void
  onSaveMeal: (meal: MealEntry) => Promise<void>
  onGoToSettings: () => void
}

type ModalStep = 'pick' | 'analyzing' | 'review'

export function CaptureModal({
  initialMode,
  editingMeal,
  settings,
  onClose,
  onSaveMeal,
  onGoToSettings,
}: CaptureModalProps) {
  const [step, setStep] = useState<ModalStep>(() =>
    editingMeal || initialMode === 'manual' ? 'review' : 'pick'
  )
  const [mealTitle, setMealTitle] = useState(() => editingMeal?.title ?? '')
  const [mealType, setMealType] = useState<MealType>(
    () => editingMeal?.mealType ?? guessMealTypeByHour()
  )
  const [items, setItems] = useState<FoodItem[]>(() =>
    editingMeal ? editingMeal.items.map((it) => ({ ...it })) : []
  )
  const [notes, setNotes] = useState(() => editingMeal?.notes ?? '')
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(
    () => editingMeal?.photoDataUrl
  )
  const [photoThumb, setPhotoThumb] = useState<string | undefined>(
    () => editingMeal?.photoDataUrl
  )
  const [source, setSource] = useState<'gemini' | 'demo' | 'manual'>(
    () => editingMeal?.source ?? 'manual'
  )
  const [confidence, setConfidence] = useState<'alta' | 'media' | 'baixa' | undefined>(
    () => editingMeal?.confidence
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const cameraInputRef = useRef<HTMLInputElement | null>(null)
  const galleryInputRef = useRef<HTMLInputElement | null>(null)

  const hasApiKey = Boolean(settings.geminiApiKey.trim())

  const totals = sumMacros(items)

  const runAnalysis = async (
    apiBase64: string,
    mimeType: string,
    previewUrl: string,
    thumbUrl: string,
    sampleId?: 'cafe' | 'almoco' | 'jantar'
  ) => {
    setPhotoPreview(previewUrl)
    setPhotoThumb(thumbUrl)
    setErrorMessage(null)
    setStep('analyzing')

    try {
      const result = hasApiKey
        ? await analyzePlatePhoto(apiBase64, mimeType, settings.geminiApiKey, settings.geminiModel)
        : await simulateDemoPlateAnalysis(sampleId)

      setMealTitle(result.mealTitle)
      setMealType(result.mealType)
      setItems(result.items)
      setNotes(result.notes)
      setConfidence(result.confidence)
      setSource(result.source)
      setStep('review')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Erro ao analisar a foto. Você pode editar os itens manualmente.'
      )
      setMealTitle('Refeição fotografada')
      setMealType(guessMealTypeByHour())
      setItems([])
      setSource('manual')
      setStep('review')
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const prepared = await preparePlateImageFromFile(file)
      await runAnalysis(
        prepared.apiBase64,
        prepared.mimeType,
        prepared.previewDataUrl,
        prepared.thumbnailDataUrl
      )
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Não foi possível ler a imagem.')
      setStep('pick')
    }
  }

  const handlePickPhoto = async (mode: 'camera' | 'gallery') => {
    if (!Capacitor.isNativePlatform()) {
      if (mode === 'camera') {
        cameraInputRef.current?.click()
      } else {
        galleryInputRef.current?.click()
      }
      return
    }

    try {
      const photo = await NativeCamera.getPhoto({
        source: mode === 'camera' ? CameraSource.Camera : CameraSource.Photos,
        resultType: CameraResultType.DataUrl,
        quality: 85,
        width: 1024,
        correctOrientation: true,
        promptLabelHeader: 'Escolher foto do prato',
        promptLabelPhoto: 'Galeria',
        promptLabelPicture: 'Tirar foto',
        promptLabelCancel: 'Cancelar',
      })
      if (!photo.dataUrl) return
      const prepared = await preparePlateImageFromDataUrl(photo.dataUrl)
      await runAnalysis(
        prepared.apiBase64,
        prepared.mimeType,
        prepared.previewDataUrl,
        prepared.thumbnailDataUrl
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (/cancel/i.test(message)) return
      setErrorMessage(message || 'Não foi possível abrir a câmera ou galeria.')
      setStep('pick')
    }
  }

  const handleSamplePlateClick = async (sampleId: 'cafe' | 'almoco' | 'jantar', imageUrl: string) => {
    if (!hasApiKey) {
      await runAnalysis('', 'image/jpeg', imageUrl, imageUrl, sampleId)
      return
    }
    try {
      const prepared = await preparePlateImageFromUrl(imageUrl)
      await runAnalysis(
        prepared.apiBase64,
        prepared.mimeType,
        prepared.previewDataUrl,
        prepared.thumbnailDataUrl,
        sampleId
      )
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Falha ao carregar foto de exemplo.')
    }
  }

  const updateItemField = <K extends keyof FoodItem>(id: string, field: K, value: FoodItem[K]) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)))
  }

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id))
  }

  const addQuickFood = (preset: (typeof QUICK_BRAZILIAN_FOODS)[number]) => {
    setItems((prev) => [
      ...prev,
      {
        id: createId('food'),
        ...preset,
      },
    ])
    if (!mealTitle.trim()) {
      setMealTitle(preset.name)
    }
  }

  const addBlankFood = () => {
    setItems((prev) => [
      ...prev,
      {
        id: createId('food'),
        name: 'Novo alimento',
        portion: '1 porção',
        grams: 100,
        calories: 120,
        protein: 8,
        carbs: 15,
        fat: 3,
      },
    ])
  }

  const scaleAllPortions = (factor: number) => {
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        grams: Math.max(1, Math.round(it.grams * factor)),
        calories: Math.max(0, Math.round(it.calories * factor)),
        protein: Math.max(0, Math.round(it.protein * factor * 10) / 10),
        carbs: Math.max(0, Math.round(it.carbs * factor * 10) / 10),
        fat: Math.max(0, Math.round(it.fat * factor * 10) / 10),
      }))
    )
  }

  const handleSave = async () => {
    if (items.length === 0 || saving) return
    setSaving(true)
    try {
      const cleanTitle =
        mealTitle.trim() || items.slice(0, 3).map((i) => i.name).join(', ') || 'Refeição'

      const meal: MealEntry = {
        id: editingMeal ? editingMeal.id : createId('meal'),
        date: editingMeal ? editingMeal.date : toLocalDateKey(new Date()),
        timestamp: editingMeal ? editingMeal.timestamp : new Date().toISOString(),
        mealType,
        title: cleanTitle,
        items,
        totalCalories: totals.calories,
        totalProtein: totals.protein,
        totalCarbs: totals.carbs,
        totalFat: totals.fat,
        photoDataUrl: photoThumb,
        notes: notes.trim() || undefined,
        confidence,
        source: editingMeal ? editingMeal.source : source,
        isSample: false,
      }
      await onSaveMeal(meal)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="capture-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && step !== 'analyzing') onClose()
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <h2 id="capture-modal-title" className="modal-title">
            {editingMeal
              ? 'Editar refeição'
              : step === 'pick'
                ? 'Registrar refeição'
                : step === 'analyzing'
                  ? 'Analisando seu prato...'
                  : 'Revisar alimentos e macros'}
          </h2>
          <button
            type="button"
            id="btn-close-capture-modal"
            className="icon-btn"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Hidden camera and gallery inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={handleFileChange}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={handleFileChange}
          />

          {errorMessage && (
            <div className="feedback-banner error" role="alert">
              {errorMessage}
            </div>
          )}

          {step === 'pick' && (
            <>
              {!hasApiKey && (
                <div className="sample-banner" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 6 }}>
                  <span>
                    <strong>Modo demonstração ativo:</strong> para reconhecer qualquer foto real do
                    seu prato com IA, cole sua chave gratuita da Gemini API em Ajustes.
                  </span>
                  <button
                    type="button"
                    className="section-action"
                    style={{ padding: 0 }}
                    onClick={() => {
                      onClose()
                      onGoToSettings()
                    }}
                  >
                    Configurar chave Gemini agora →
                  </button>
                </div>
              )}

              <div className="capture-actions-grid">
                <button
                  type="button"
                  id="btn-open-native-camera"
                  className="capture-tile is-primary"
                  onClick={() => void handlePickPhoto('camera')}
                >
                  <Camera size={26} />
                  <span>Tirar foto agora</span>
                </button>

                <button
                  type="button"
                  id="btn-open-gallery"
                  className="capture-tile"
                  onClick={() => void handlePickPhoto('gallery')}
                >
                  <ImageIcon size={26} />
                  <span>Escolher foto</span>
                </button>
              </div>

              <div>
                <div className="section-header">
                  <h3 className="section-title">Ou testar com um prato de exemplo</h3>
                </div>
                <div className="sample-plates-grid">
                  {SAMPLE_PLATES.map((plate) => (
                    <button
                      key={plate.id}
                      type="button"
                      id={`btn-sample-plate-${plate.id}`}
                      className="sample-plate-card"
                      onClick={() => handleSamplePlateClick(plate.id, plate.imageUrl)}
                    >
                      <img src={plate.imageUrl} alt={plate.label} />
                      <span className="sample-plate-caption">{plate.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                id="btn-switch-manual"
                className="btn-secondary"
                onClick={() => {
                  setSource('manual')
                  setStep('review')
                }}
              >
                <UtensilsCrossed size={16} />
                Lançar alimentos manualmente sem foto
              </button>
            </>
          )}

          {step === 'analyzing' && (
            <div className="preview-photo-box">
              {photoPreview && <img src={photoPreview} alt="Prato sendo analisado" />}
              <div className="analyzing-overlay">
                <div className="scan-spinner" aria-hidden="true" />
                <strong>
                  {hasApiKey
                    ? `Identificando alimentos com ${settings.geminiModel}...`
                    : 'Simulando reconhecimento do prato...'}
                </strong>
                <span style={{ fontSize: '0.8rem', opacity: 0.88 }}>
                  Estimando porções, calorias, proteína, carboidratos e gorduras
                </span>
              </div>
            </div>
          )}

          {step === 'review' && (
            <>
              {photoPreview && (
                <div className="preview-photo-box">
                  <img src={photoPreview} alt="Foto do prato" />
                </div>
              )}

              <div className="review-totals-strip tabular-nums">
                <div className="review-total-cell">
                  <span className="review-total-num">{totals.calories}</span>
                  <span className="review-total-label">kcal</span>
                </div>
                <div className="review-total-cell">
                  <span className="review-total-num protein">{totals.protein}g</span>
                  <span className="review-total-label">Proteína</span>
                </div>
                <div className="review-total-cell">
                  <span className="review-total-num">{totals.carbs}g</span>
                  <span className="review-total-label">Carbo</span>
                </div>
                <div className="review-total-cell">
                  <span className="review-total-num">{totals.fat}g</span>
                  <span className="review-total-label">Gordura</span>
                </div>
              </div>

              <div className="meal-type-pills" role="radiogroup" aria-label="Tipo de refeição">
                {MEAL_TYPE_ORDER.map((type) => (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={mealType === type}
                    className={`meal-type-pill ${mealType === type ? 'is-active' : ''}`}
                    onClick={() => setMealType(type)}
                  >
                    {MEAL_TYPE_LABELS[type].replace(' da manhã', '')}
                  </button>
                ))}
              </div>

              <div className="field-group">
                <label htmlFor="meal-title-input" className="field-label">
                  Nome da refeição
                </label>
                <input
                  id="meal-title-input"
                  type="text"
                  className="text-input"
                  value={mealTitle}
                  onChange={(e) => setMealTitle(e.target.value)}
                  placeholder="Ex: Arroz, feijão e frango grelhado"
                />
              </div>

              {notes && (
                <div className="feedback-banner success">
                  <Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {notes}
                </div>
              )}

              {items.length > 0 && (
                <div className="portion-scale-row">
                  <span>Ajustar tamanho do prato inteiro:</span>
                  <div className="scale-btns">
                    <button type="button" className="scale-btn" onClick={() => scaleAllPortions(0.8)}>
                      -20%
                    </button>
                    <button type="button" className="scale-btn" onClick={() => scaleAllPortions(1.2)}>
                      +20%
                    </button>
                    <button type="button" className="scale-btn" onClick={() => scaleAllPortions(1.5)}>
                      1.5x
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="section-header" style={{ marginBottom: 0 }}>
                  <h3 className="section-title">Alimentos identificados ({items.length})</h3>
                  <button type="button" className="section-action" onClick={addBlankFood}>
                    <Plus size={14} />
                    Item livre
                  </button>
                </div>

                {items.map((item) => (
                  <div key={item.id} className="editable-food-card">
                    <div className="editable-food-top">
                      <input
                        type="text"
                        className="editable-food-name"
                        value={item.name}
                        onChange={(e) => updateItemField(item.id, 'name', e.target.value)}
                        aria-label="Nome do alimento"
                      />
                      <button
                        type="button"
                        className="btn-ghost is-danger"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remover ${item.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="editable-portion-row">
                      <div className="mini-field">
                        <label>Porção</label>
                        <input
                          type="text"
                          value={item.portion}
                          onChange={(e) => updateItemField(item.id, 'portion', e.target.value)}
                        />
                      </div>
                      <div className="mini-field tabular-nums">
                        <label>Peso (g)</label>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={item.grams}
                          onChange={(e) =>
                            updateItemField(item.id, 'grams', Math.max(1, Number(e.target.value) || 0))
                          }
                        />
                      </div>
                    </div>

                    <div className="editable-macros-row tabular-nums">
                      <div className="mini-field">
                        <label>kcal</label>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={item.calories}
                          onChange={(e) =>
                            updateItemField(item.id, 'calories', Math.max(0, Number(e.target.value) || 0))
                          }
                        />
                      </div>
                      <div className="mini-field">
                        <label>Prot (g)</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          value={item.protein}
                          onChange={(e) =>
                            updateItemField(item.id, 'protein', Math.max(0, Number(e.target.value) || 0))
                          }
                        />
                      </div>
                      <div className="mini-field">
                        <label>Carb (g)</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          value={item.carbs}
                          onChange={(e) =>
                            updateItemField(item.id, 'carbs', Math.max(0, Number(e.target.value) || 0))
                          }
                        />
                      </div>
                      <div className="mini-field">
                        <label>Gord (g)</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          value={item.fat}
                          onChange={(e) =>
                            updateItemField(item.id, 'fat', Math.max(0, Number(e.target.value) || 0))
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div>
                  <p className="field-hint" style={{ marginBottom: 7 }}>
                    Adicionar alimento rápido:
                  </p>
                  <div className="quick-add-scroll">
                    {QUICK_BRAZILIAN_FOODS.slice(0, 10).map((food) => (
                      <button
                        key={food.name}
                        type="button"
                        className="quick-food-chip"
                        onClick={() => addQuickFood(food)}
                      >
                        + {food.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {step === 'review' && (
          <div className="modal-footer">
            {!editingMeal && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setStep('pick')}
              >
                Trocar foto
              </button>
            )}
            <button
              type="button"
              id="btn-save-meal"
              className="btn-primary"
              style={{ flex: 1 }}
              disabled={items.length === 0 || saving}
              onClick={handleSave}
            >
              {saving
                ? 'Salvando...'
                : editingMeal
                  ? 'Salvar alterações'
                  : `Salvar (${totals.calories} kcal)`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
