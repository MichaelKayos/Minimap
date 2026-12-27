/**
 * Aufnahmen eines Bereichs (design-studio/14). Sichtbar nimmt `Page.captureScreenshot`
 * den Ausschnitt; sein `clip` rechnet in Dokumentkoordinaten (gemessen mit Electron
 * 45.7.0), also kommt der Rollweg dazu. Eingefroren schneidet die Aufnahme aus dem
 * Bild des Einfrierens, das zur selben Dokumentgeneration gehört; verborgen ohne
 * Bild ergibt sie `hidden` (`Page.captureScreenshot` hängt dann, Spike 03).
 * Das Ergebnis ist PNG in Gerätepixeln, mit Layoutgröße und Maßstab
 * (Gerätepixel je CSS-Pixel).
 */
import type { NativeImage } from 'electron'
import type { BrowserReason, DocumentRef, ViewportSize } from '../../../shared/browser'
import type { Refused } from '../../../shared/file-problem'
import type { CaptureBytes, CssRect } from '../../ports/browser-host'
import { CAPTURE_LIMIT_MS, isRefused, pngSize } from './guest-cdp'
import { scrollOfPage } from './guest-marking'

type Answer<T> = T | Refused<BrowserReason>

/** Das Bild des Einfrierens, verlustfrei bis zum Auftauen, mit seiner Generation. */
export interface KeptImage {
  image: NativeImage
  documentEpoch: number
  viewport: ViewportSize
}

/** Der Ausschnitt eines Bildes in Pixeln, der zu einem Rechteck im Viewport gehört. */
export function cropRect(
  image: { width: number; height: number },
  viewport: ViewportSize,
  clip: CssRect
): { x: number; y: number; width: number; height: number } | undefined {
  if (viewport.width <= 0 || viewport.height <= 0) return undefined
  const sx = image.width / viewport.width
  const sy = image.height / viewport.height
  const x = Math.max(0, Math.round(clip.x * sx))
  const y = Math.max(0, Math.round(clip.y * sy))
  const width = Math.min(image.width - x, Math.round(clip.width * sx))
  const height = Math.min(image.height - y, Math.round(clip.height * sy))
  return width > 0 && height > 0 ? { x, y, width, height } : undefined
}

interface CaptureOptions {
  queryable(document: DocumentRef): Refused<BrowserReason> | undefined
  command<T extends object>(document: DocumentRef, method: string, params: object, limitMs?: number): Promise<Answer<T>>
  visible(): boolean
  kept(): KeptImage | undefined
  viewport(): ViewportSize
}

export function createCapture({ queryable, command, visible, kept, viewport }: CaptureOptions) {
  return async function capture(document: DocumentRef, clip: CssRect): Promise<Answer<CaptureBytes>> {
    const blocked = queryable(document)
    if (blocked) return blocked
    const frozen = kept()
    if (frozen) {
      if (frozen.documentEpoch !== document.documentEpoch) return { reason: 'stale-document' }
      const part = cropRect(frozen.image.getSize(), frozen.viewport, clip)
      if (!part) return { reason: 'failed' }
      const png = new Uint8Array(frozen.image.crop(part).toPNG())
      const size = { width: part.width, height: part.height }
      return { png, size, viewport: frozen.viewport, scale: size.width / clip.width }
    }
    if (!visible()) return { reason: 'hidden' }
    const scroll = await scrollOfPage(command, document)
    if (isRefused(scroll)) return scroll
    const shot = await command<{ data: string }>(
      document,
      'Page.captureScreenshot',
      { format: 'png', clip: { ...clip, x: clip.x + scroll.x, y: clip.y + scroll.y, scale: 1 } },
      CAPTURE_LIMIT_MS
    )
    if (isRefused(shot)) return shot
    const png = new Uint8Array(Buffer.from(shot.data, 'base64'))
    const size = pngSize(png)
    return { png, size, viewport: viewport(), scale: clip.width > 0 ? size.width / clip.width : 0 }
  }
}
