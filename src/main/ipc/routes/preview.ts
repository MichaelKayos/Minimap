/** Anfragen des Bereichs Vorschau. */
import { preview } from '../../../shared/contract/preview'
import { type AutoSave, type PreviewWatch, openEntry, saveFile } from '../../explorer'
import type { SystemHost } from '../../host'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { PlatformId } from '../../ports/host-platform'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'
import { environmentPathIn } from './window'

/** Was die Routen der Vorschau brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
interface PreviewParts {
  host: PlatformId
  files: EnvironmentFiles
  registry: Pick<WindowRegistry, 'environmentOf'>
  system: Pick<SystemHost, 'dialog' | 'shell'>
  autoSave: Pick<AutoSave, 'autoSaveOn'>
  scopeOf: ScopeOf
  /** Die Vorschau je Fenster, einmal im Zusammenbau gebaut (technik/177). */
  previews: PreviewWatch
  log: Pick<Logger, 'error'>
}

export function routePreview(router: AppRouter, parts: PreviewParts): Disposable {
  const { files, registry, autoSave } = parts
  const environmentPathOf = environmentPathIn(registry)
  return router.area(preview, {
    show: ({ slot, path }, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) parts.previews.showPreview(files, environment.path, slot, path, sender, parts.scopeOf, parts.log)
    },
    openFile: async (path, sender) => (await openEntry(parts, environmentPathOf(sender), path, sender)) ?? null,
    save: ({ path, text, expectedHash, overwrite }, sender) =>
      saveFile(files, environmentPathOf(sender), path, text, expectedHash, overwrite),
    autoSave: () => autoSave.autoSaveOn()
  })
}
