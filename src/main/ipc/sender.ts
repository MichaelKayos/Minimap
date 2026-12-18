/** Wer eine Anfrage schicken darf: nur der Hauptrahmen eines Fensters der App. */
import type { Page } from '../ports/page'
import type { Router } from './router'

/**
 * Was ein Absender über IPC mitschickt, so weit der Router es prüft. Die
 * Ereignisse von `ipcMain` erfüllen es (architecture/93: ohne Import von Electron).
 */
export interface AppIpcEvent {
  readonly sender: Page & { readonly mainFrame: unknown }
  /** Der Rahmen, aus dem die Anfrage kam; `null`, wenn er schon weg ist. */
  readonly senderFrame: { readonly url: string } | null
}

/**
 * Der Router der App: Absender sind Seiten der App. Die Routen kennen nur den
 * Port `Page`; was Electron sonst am Ereignis hat, bleibt hier.
 */
export type AppRouter = Router<{ sender: Page }>

/**
 * `isAppPage`: Zeigt ein Rahmen die Seite der App? `hasAppWindow`: Gehört der
 * Absender zu einem Fenster? Beides weiß nur `windows.ts`, das der Zusammenbau anlegt.
 */
export function fromAppWindow(windows: {
  isAppPage(url: string): boolean
  hasAppWindow(sender: AppIpcEvent['sender']): boolean
}): (event: AppIpcEvent) => boolean {
  const { isAppPage, hasAppWindow } = windows
  return (event) => {
    // Ein eingebetteter Rahmen, etwa aus einer Vorschau, fragt nie selbst.
    if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return false
    // Auch an der Adresse: Ein Fenster, das doch woanders hin navigiert ist, fragt nicht (A12).
    if (!isAppPage(event.senderFrame.url)) return false
    return hasAppWindow(event.sender)
  }
}
