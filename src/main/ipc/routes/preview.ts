/** Anfragen des Bereichs Vorschau. */
import { preview } from '../../../shared/contract/preview'
import { autoSaveOn } from '../../auto-save'
import { openEntry } from '../../explorer/open-entry'
import { showPreview } from '../../explorer/preview-watch'
import { saveFile } from '../../explorer/save'
import { windowRegistry } from '../../window-registry'
import type { PlatformId } from '../../ports/host-platform'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathOf } from './window'

export function routePreview(router: AppRouter, host: PlatformId): Disposable {
  return disposeAll([
    router.on(preview.show, ({ slot, path }, sender) => {
      const environment = windowRegistry().environmentOf(sender)
      if (environment) showPreview(environment.path, slot, path, sender)
    }),
    router.handle(preview.openFile, async (path, sender) => (await openEntry(environmentPathOf(sender), path, host, sender)) ?? null),
    router.handle(preview.save, ({ path, text, expectedHash, overwrite }, sender) =>
      saveFile(environmentPathOf(sender), path, text, expectedHash, overwrite)
    ),
    router.handle(preview.autoSave, () => autoSaveOn())
  ])
}
