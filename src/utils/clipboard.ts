import { Clipboard } from '@capacitor/clipboard'
import { Capacitor } from '@capacitor/core'

export async function readClipboardText(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const result = await Clipboard.read()
    return (result.value || '').trim()
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    const text = await navigator.clipboard.readText()
    return (text || '').trim()
  }

  throw new Error(
    'Não foi possível ler a área de transferência automaticamente. Segure o dedo no campo e toque em Colar.'
  )
}
