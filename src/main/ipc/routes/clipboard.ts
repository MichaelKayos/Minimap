/** Die Zwischenablage für die Terminals. */
import { clipboard } from '../../../shared/contract/clipboard'
import { logError } from '../../logger'
import type { Page } from '../../ports/page'
import { clipboardHost } from '../../system-host'
import { windowRegistry } from '../../window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

/** Lesen und schreiben darf nur das Fenster, das gerade den Fokus hat (A12, Nachlauf 01). */
function hasFocus(sender: Pick<Page, 'id'>): boolean {
  return windowRegistry().focusedPage()?.id === sender.id
}

export function routeClipboard(router: AppRouter): Disposable {
  return disposeAll([
    router.handle(clipboard.readText, (_input, sender) => (hasFocus(sender) ? clipboardHost().readText() : '')),
    router.handle(clipboard.readPaste, (_input, sender) =>
      hasFocus(sender) ? clipboardHost().readPaste() : { kind: 'nothing' as const }),
    router.handle(clipboard.writeText, async (text, sender) => {
      if (!hasFocus(sender)) return { ok: false }
      try {
        await clipboardHost().writeText(text)
        return { ok: true }
      } catch (error) {
        logError('In die Zwischenablage schreiben', error)
        return { ok: false }
      }
    })
  ])
}
