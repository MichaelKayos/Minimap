import type { ViewportSize } from '../../../shared/browser'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { devUrlSource, sourceUrl } from '../../../shared/studio/source'

/** Die Adresse eines lokalen Entwicklungsservers ohne Suche und Anker; sonst `undefined`. */
export function publicAddress(url?: string): string | undefined {
  if (!url) return undefined
  const source = devUrlSource(url.split(/[?#]/)[0] ?? '')
  return 'reason' in source ? undefined : sourceUrl(source)
}

/** Ob das Modell des Entwurfs Bilder annimmt und der Anbieter Anhänge bestätigt hat. */
export function previewImages(capabilities: NativeCapabilities | undefined, model: string | undefined): boolean {
  return (
    capabilities?.features.attachments === 'confirmed' &&
    capabilities.models.some((item) => item.id === model && item.images)
  )
}

interface EvidenceData {
  url: string | undefined
  viewport: ViewportSize | undefined
  /** Die markierten Elemente oder der Ausschnitt. */
  selection: unknown
  output: string | undefined
}

/** Der Text, den „Zum Entwurf“ anhängt: die eigene Rückmeldung, darunter die Belege als JSON. */
export function evidenceText(feedback: string, label: string, data: EvidenceData): string {
  return [feedback.trim(), label + '\n> ' + JSON.stringify(data)].filter(Boolean).join('\n\n')
}
