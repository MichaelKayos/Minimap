/** Anfragen des Bereichs Vorschau. */
import { preview } from '../../../shared/contract/preview'
import type { AutoSave } from '../../explorer/auto-save'
import type { SystemHost } from '../../host/system-host'
import { openEntry } from '../../explorer/open-entry'
import { showPreview } from '../../explorer/preview-watch'
import type { PreviewTickets } from '../../explorer/preview-tickets'
import { saveFile } from '../../explorer/save'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { PlatformId } from '../../ports/host-platform'
import type { AppRouter } from '../sender'
import type { Disposable, ScopeOf } from '../../page/window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathIn } from './window'

/** Was die Routen der Vorschau brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
interface PreviewParts {
  host: PlatformId
  files: EnvironmentFiles
  registry: Pick<WindowRegistry, 'environmentOf'>
  system: Pick<SystemHost, 'dialog' | 'shell'>
  autoSave: Pick<AutoSave, 'autoSaveOn'>
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
  /** Die Tickets der HTML-Vorschau; dieselben, die das Schema kennt. */
  tickets: Pick<PreviewTickets, 'issueTicket'>
}

export function routePreview(router: AppRouter, parts: PreviewParts): Disposable {
  const { files, registry, autoSave } = parts
  const environmentPathOf = environmentPathIn(registry)
  return disposeAll([
    router.on(preview.show, ({ slot, path }, sender) => {
      const environment = registry.environmentOf(sender)
      const { scopeOf, log, tickets } = parts
      if (environment) showPreview({ files, environmentPath: environment.path, slot, entry: path, contents: sender, scopeOf, log, tickets })
    }),
    router.handle(preview.openFile, async (path, sender) => (await openEntry(parts, environmentPathOf(sender), path, sender)) ?? null),
    router.handle(preview.save, ({ path, text, expectedHash, overwrite }, sender) =>
      saveFile(files, environmentPathOf(sender), path, text, expectedHash, overwrite)
    ),
    router.handle(preview.autoSave, () => autoSave.autoSaveOn())
  ])
}
