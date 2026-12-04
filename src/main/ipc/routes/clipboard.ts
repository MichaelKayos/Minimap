/** Die Zwischenablage für die Terminals. */
import { BrowserWindow, clipboard as electronClipboard, type WebContents } from 'electron'
import { clipboard } from '../../../shared/contract/clipboard'
import { readPaste } from '../../clipboard-paste'
import { logError } from '../../logger'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

/** Lesen und schreiben darf nur das Fenster, das gerade den Fokus hat (A12, Nachlauf 01). */
function hasFocus(sender: WebContents): boolean {
  return BrowserWindow.getFocusedWindow()?.webContents === sender
}

export function routeClipboard(router: AppRouter): Disposable {
  return disposeAll([
    router.handle(clipboard.readText, (_input, sender) => (hasFocus(sender) ? electronClipboard.readText() : '')),
    router.handle(clipboard.readPaste, (_input, sender) =>
      hasFocus(sender) ? readPaste(electronClipboard) : { kind: 'nothing' as const }),
    router.on(clipboard.writeText, (text, sender) => {
      if (!hasFocus(sender)) return
      electronClipboard.writeText(text).catch((error: unknown) => logError('In die Zwischenablage schreiben', error))
    })
  ])
}
