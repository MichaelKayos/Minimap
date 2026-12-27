/**
 * Port `WindowCapture` mit Electron (agenten-zugriff/09, Spike 03): `webContents.capturePage()` des Fensters und,
 * parallel, jedes sichtbaren Studio-Gastes (die `WebContentsView`s in `contentView`, wie `browser-guest.ts` sie
 * einhängt). Unter Windows fehlen die Gäste im Fensterbild in jedem Zustand; darum werden sie eigens aufgenommen und
 * im Handler dazugesetzt. Ein eingefrorener Gast ist verborgen (`setVisible(false)`), sein Bild steht schon in der
 * Seite und damit im Fensterbild.
 *
 * - Verborgen (Tray) oder minimiert: `window-hidden` ohne Aufnahme. Im Tray hängt `capturePage()` ohne
 *   `setBackgroundThrottling(false)`; das schalten wir nicht um, der Mensch sieht das Fenster ja auch nicht.
 * - Jede Aufnahme mit Frist (`CAPTURE_LIMIT_MS`); das Fenster ohne Bild ist `capture-failed`, ein Gast ohne Bild
 *   fehlt nur (Teilbild).
 * - Maße aus der Bitmap (`getSize()` liefert unter Windows Gerätepixel wie `toBitmap()`), nicht aus
 *   `getContentSize()`; passt die Länge der Bitmap nicht zu den Maßen, gilt die Aufnahme als gescheitert.
 *
 * Nur unter Windows 11 mit Electron 45.7.0 gemessen. macOS und Linux sind nicht geprüft: ob `getSize()` dort
 * Gerätepixel meldet, ob die Bitmap dieselbe Reihenfolge hat, ob Gäste dort schon im Fensterbild stehen und wie sich
 * verdeckte Fenster verhalten.
 */
import { nativeImage, type BrowserWindow, type NativeImage, type WebContents } from 'electron'
import type { Bitmap, GuestLayer, PixelSize } from '../../../shared/agent-api/glance'
import type { Refused } from '../../../shared/file-problem'
import type { EncodedImage, WindowCapture, WindowCaptureReason, WindowShot } from '../../ports/window-capture'
import { CAPTURE_LIMIT_MS, pngSize } from './guest-cdp'
import { browserWindowOf } from './windows'

/** Was der Adapter vom Fenster braucht. */
type CaptureWindow = Pick<
  BrowserWindow,
  'isDestroyed' | 'isVisible' | 'isMinimized' | 'getContentBounds' | 'webContents' | 'contentView'
>

interface WindowCaptureOptions {
  /** Das Fenster der Seite; ohne Angabe das echte nach der Kennung seiner WebContents. */
  windowOf?: (pageId: number) => CaptureWindow | undefined
  limitMs?: number
  images?: Pick<typeof nativeImage, 'createFromBitmap'>
}

const failed: Refused<'capture-failed'> = { reason: 'capture-failed' }

/** Das Ergebnis oder `undefined` nach der Frist; ein Fehler zählt wie keine Antwort. */
async function withinLimit<T>(start: () => Promise<T>, limitMs: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<undefined>((done) => {
    timer = setTimeout(() => done(undefined), limitMs)
  })
  try {
    return await Promise.race([start().catch(() => undefined), late])
  } finally {
    clearTimeout(timer)
  }
}

/** Die Bitmap eines Bildes, oder `undefined`, wenn es leer ist oder Länge und Maße nicht passen. */
function bitmapOf(image: NativeImage | undefined): Bitmap | undefined {
  if (!image || image.isEmpty()) return undefined
  const { width, height } = image.getSize()
  const data = image.toBitmap()
  if (width <= 0 || height <= 0 || data.length !== width * height * 4) return undefined
  return { width, height, data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength) }
}

interface ShownGuest {
  contents: WebContents
  bounds: GuestLayer['bounds']
}

/** Die sichtbaren Gäste des Fensters in der Reihenfolge der Views. */
function shownGuests(window: CaptureWindow): ShownGuest[] {
  return window.contentView.children.flatMap((child) =>
    'webContents' in child && child.getVisible()
      ? [{ contents: (child as { webContents: WebContents }).webContents, bounds: child.getBounds() }]
      : []
  )
}

export function electronWindowCapture({
  windowOf = (pageId) => browserWindowOf({ pageId }),
  limitMs = CAPTURE_LIMIT_MS,
  images = nativeImage
}: WindowCaptureOptions = {}): WindowCapture {
  async function shoot(pageId: number): Promise<WindowShot | Refused<WindowCaptureReason>> {
    const window = windowOf(pageId)
    if (!window || window.isDestroyed()) return failed
    if (!window.isVisible() || window.isMinimized()) return { reason: 'window-hidden' }
    const guests = shownGuests(window)
    const [base, ...shots] = await Promise.all([
      withinLimit(() => window.webContents.capturePage(), limitMs),
      ...guests.map((guest) => withinLimit(() => guest.contents.capturePage(), limitMs))
    ])
    const bitmap = bitmapOf(base)
    const contentWidth = window.getContentBounds().width
    if (!bitmap || contentWidth <= 0) return failed
    return {
      window: bitmap,
      scale: bitmap.width / contentWidth,
      guests: guests.map((guest, at) => ({ bounds: guest.bounds, bitmap: bitmapOf(shots[at]) }))
    }
  }

  return {
    async shoot(pageId) {
      try {
        return await shoot(pageId)
      } catch {
        return failed
      }
    },
    async encodePng(bitmap: Bitmap, size: PixelSize): Promise<EncodedImage | Refused<'capture-failed'>> {
      try {
        const data = Buffer.from(bitmap.data.buffer, bitmap.data.byteOffset, bitmap.data.byteLength)
        const image = images.createFromBitmap(data, { width: bitmap.width, height: bitmap.height })
        const same = size.width === bitmap.width && size.height === bitmap.height
        const sized = same ? image : image.resize({ width: size.width, height: size.height, quality: 'best' })
        const png = new Uint8Array(sized.toPNG())
        const encoded = pngSize(png)
        return encoded.width > 0 && encoded.height > 0 ? { png, size: encoded } : failed
      } catch {
        return failed
      }
    }
  }
}
