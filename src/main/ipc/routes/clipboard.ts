/** Die Zwischenablage für die Terminals. */
import { clipboard as electronClipboard } from 'electron'
import { clipboard } from '../../../shared/contract/clipboard'
import { logError } from '../../logger'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

export function routeClipboard(router: AppRouter): Disposable {
  return disposeAll([
    router.handle(clipboard.readText, () => electronClipboard.readText()),
    router.handle(clipboard.hasImage, () => electronClipboard.has('image/png')),
    router.on(clipboard.writeText, (text) => {
      electronClipboard.writeText(text).catch((error: unknown) => logError('In die Zwischenablage schreiben', error))
    })
  ])
}
