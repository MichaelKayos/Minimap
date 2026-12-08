/** Wer eine Anfrage schicken darf: nur der Hauptrahmen eines Fensters der App. */
import { BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import type { Page } from '../ports/page'
import { isAppPage } from '../windows'
import type { Router } from './router'

type AppIpcEvent = IpcMainEvent | IpcMainInvokeEvent

/**
 * Der Router der App: Absender sind Seiten der App. Die Routen kennen nur den
 * Port `Page`; was Electron sonst am Ereignis hat, bleibt hier.
 */
export type AppRouter = Router<{ sender: Page }>

export function fromAppWindow(event: AppIpcEvent): boolean {
  // Ein eingebetteter Rahmen, etwa aus einer Vorschau, fragt nie selbst.
  if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return false
  // Auch an der Adresse: Ein Fenster, das doch woanders hin navigiert ist, fragt nicht (A12).
  if (!isAppPage(event.senderFrame.url)) return false
  return BrowserWindow.fromWebContents(event.sender) !== null
}
