/**
 * Das Laden der Seite eines Fensters (`windows.ts`). Geht das Fenster zu, solange
 * seine Seite noch lädt, etwa wenn die App gleich nach dem Start endet, lehnt
 * Electron `loadURL` mit `ERR_FAILED (-2)` ab, oft noch bevor das Fenster als
 * zerstört gilt. Das ist gewollt und kein Fehler; jedes andere Scheitern steht im
 * Protokoll.
 */
import type { Logger } from '../../ports/logger'

/** Das Fenster, soweit es ums Laden seiner Seite geht. */
interface LoadingPage {
  loadURL(url: string): Promise<void>
  isDestroyed(): boolean
  on(event: 'close', listener: () => void): unknown
}

/** Lädt `url` in die Seite; scheitert das Laden, steht es im Protokoll, außer das Fenster geht zu oder ist fort. */
export function loadPage(page: LoadingPage, url: string, log: Pick<Logger, 'error'>): void {
  let closing = false
  page.on('close', () => {
    closing = true
  })
  page.loadURL(url).catch((error: unknown) => {
    if (!closing && !page.isDestroyed()) log.error('Fenster laden', error)
  })
}
