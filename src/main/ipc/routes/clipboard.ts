/** Die Zwischenablage für die Terminals. */
import { clipboard } from '../../../shared/contract/clipboard'
import type { WindowConnection } from '../../ports/connection'
import type { ClipboardHost } from '../../ports/host-clipboard'
import type { Logger } from '../../ports/logger'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'

export function routeClipboard(
  router: AppRouter,
  clipboardHost: ClipboardHost,
  registry: Pick<WindowRegistry, 'focusedPage'>,
  log: Pick<Logger, 'error'>
): Disposable {
  /** Lesen und schreiben darf nur das Fenster, das gerade den Fokus hat (A12, Nachlauf 01). */
  const hasFocus = (sender: Pick<WindowConnection, 'id'>): boolean => registry.focusedPage()?.id === sender.id

  async function write(sender: WindowConnection, save: () => Promise<void>) {
    if (!hasFocus(sender)) return { ok: false }
    try {
      await save()
      return { ok: true }
    } catch (error) {
      log.error('In die Zwischenablage schreiben', error)
      return { ok: false }
    }
  }

  return router.area(clipboard, {
    readText: (_input, sender) => (hasFocus(sender) ? clipboardHost.readText() : ''),
    readPaste: (_input, sender) => (hasFocus(sender) ? clipboardHost.readPaste() : { kind: 'nothing' as const }),
    writeText: (text, sender) => write(sender, () => clipboardHost.writeText(text)),
    writeImage: (png, sender) => write(sender, () => clipboardHost.writeImage(png))
  })
}
