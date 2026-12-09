export interface PreparedPlateImage {
  /** Base64 payload without data URI prefix, sized for Gemini API */
  apiBase64: string
  mimeType: 'image/jpeg'
  /** Compact Data URL saved locally in IndexedDB */
  thumbnailDataUrl: string
  /** Higher-res preview Data URL for the capture review screen */
  previewDataUrl: string
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem selecionada.'))
    img.src = src
  })
}

function renderResizedJpeg(img: HTMLImageElement, maxDimension: number, quality: number): string {
  let { width, height } = img
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width)
      width = maxDimension
    } else {
      width = Math.round((width * maxDimension) / height)
      height = maxDimension
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Falha ao inicializar canvas para processar a foto.')
  ctx.drawImage(img, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

export async function preparePlateImageFromBlob(blob: Blob): Promise<PreparedPlateImage> {
  const objectUrl = URL.createObjectURL(blob)
  try {
    const img = await loadImage(objectUrl)
    const previewDataUrl = renderResizedJpeg(img, 1024, 0.84)
    const thumbnailDataUrl = renderResizedJpeg(img, 480, 0.76)
    const apiBase64 = previewDataUrl.split(',')[1] || ''
    return {
      apiBase64,
      mimeType: 'image/jpeg',
      thumbnailDataUrl,
      previewDataUrl,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export async function preparePlateImageFromFile(file: File): Promise<PreparedPlateImage> {
  return preparePlateImageFromBlob(file)
}

export async function preparePlateImageFromUrl(url: string): Promise<PreparedPlateImage> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error('Não foi possível carregar a imagem selecionada.')
  }
  const blob = await response.blob()
  return preparePlateImageFromBlob(blob)
}

export async function preparePlateImageFromDataUrl(dataUrl: string): Promise<PreparedPlateImage> {
  const img = await loadImage(dataUrl)
  const previewDataUrl = renderResizedJpeg(img, 1024, 0.84)
  const thumbnailDataUrl = renderResizedJpeg(img, 480, 0.76)
  const apiBase64 = previewDataUrl.split(',')[1] || ''
  return {
    apiBase64,
    mimeType: 'image/jpeg',
    thumbnailDataUrl,
    previewDataUrl,
  }
}
