/**
 * Was die Vorschau bei einer HTML-Datei zeigt (Spec `html-vorschau` 4.2): den
 * Rahmen mit der Adresse des Hauptprozesses, „zu groß“ oder den Quelltext.
 */
import type { FilePreview } from '../../../shared/explorer'

type HtmlMode = { show: 'frame'; url: string } | { show: 'too-large' } | { show: 'source' }

/** Nur für Dateien, die `isHtmlFile` als HTML kennt. Ohne Text oder Adresse bleibt der Quelltext. */
export function htmlModeOf(preview: FilePreview | undefined, showSource: boolean): HtmlMode {
  if (showSource || preview?.kind !== 'text') return { show: 'source' }
  if (preview.tooLargeToRender) return { show: 'too-large' }
  return preview.frameUrl === undefined ? { show: 'source' } : { show: 'frame', url: preview.frameUrl }
}
