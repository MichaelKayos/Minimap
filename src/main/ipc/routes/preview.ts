/** Anfragen des Bereichs Vorschau. */
import { preview } from '../../../shared/contract/preview'
import { openEntry } from '../../explorer/open-entry'
import { showPreview } from '../../explorer/preview-watch'
import { environmentOf } from '../../windows'
import type { PlatformId } from '../../ports/host-platform'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathOf } from './window'

export function routePreview(router: AppRouter, host: PlatformId): Disposable {
  return disposeAll([
    router.on(preview.show, ({ slot, path }, sender) => {
      const environment = environmentOf(sender)
      if (environment) showPreview(environment.path, slot, path, sender)
    }),
    router.handle(preview.openFile, (path, sender) => openEntry(environmentPathOf(sender), path, host, sender))
  ])
}
