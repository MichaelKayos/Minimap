/** Die Zwischenablage für die Terminals. */
import { clipboard } from '../../../shared/contract/clipboard'
import type { Page } from '../../ports/page'
import type { ClipboardHost } from '../../ports/host-clipboard'
import type { Logger } from '../../ports/logger'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { disposeAll } from '../../lifecycle/dispose-all'

export function routeClipboard(
  router: AppRouter,
  clipboardHost: ClipboardHost,
  registry: Pick<WindowRegistry, 'focusedPage'>,
  log: Pick<Logger, 'error'>
): Disposable {
  /** Lesen und schreiben darf nur das Fenster, das gerade den Fokus hat (A12, Nachlauf 01). */
  const hasFocus = (sender: Pick<Page, 'id'>): boolean => registry.focusedPage()?.id === sender.id

  return disposeAll(
    [
      router.handle(clipboard.readText, (_input, sender) => (hasFocus(sender) ? clipboardHost.readText() : '')),
      router.handle(clipboard.readPaste, (_input, sender) =>
        hasFocus(sender) ? clipboardHost.readPaste() : { kind: 'nothing' as const }
      ),
      router.handle(clipboard.writeText, async (text, sender) => {
        if (!hasFocus(sender)) return { ok: false }
        try {
          await clipboardHost.writeText(text)
          return { ok: true }
        } catch (error) {
          log.error('In die Zwischenablage schreiben', error)
          return { ok: false }
        }
      })
    ],
    log
  )
}
