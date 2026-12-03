/** Wer eine Anfrage schicken darf: nur der Hauptrahmen eines Fensters der App. */
import { BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'

export type AppIpcEvent = IpcMainEvent | IpcMainInvokeEvent

export function fromAppWindow(event: AppIpcEvent): boolean {
  // Ein eingebetteter Rahmen, etwa aus einer Vorschau, fragt nie selbst.
  if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return false
  return BrowserWindow.fromWebContents(event.sender) !== null
}
