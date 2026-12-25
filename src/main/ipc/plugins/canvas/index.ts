import type { CoreFields } from '../core-fields'
/**
 * Haupt-Teil der Canvas (erweiterungen/08): Er baut ihren Dienst, die Canvas je Fenster (`createCanvasWatch`), selbst
 * aus Teilen des Kerns und meldet den Bereich `canvas` an; der Zusammenbau kennt die Canvas nicht. Abgeschaltet
 * enden ihre Routen, offene Canvas-Felder zeigen die Datei als Text. Dazu die Whiteboard-Bibliothek (`library/`,
 * whiteboards/06) mit dem Bereich `whiteboardLibrary` und dem Wächter des Boards im Editor.
 *
 * `canvas.saved` (architecture/127) entsteht hier, mit dem `scope` der Erweiterung: Die Route ruft `saved`, wenn
 * ihr Speichern die Datei schrieb. Abgeschaltet meldet sie nichts.
 */
import type { AbsolutePath, EntryPath } from '../../../../shared/brands'
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { ImageResources } from '../../../page/image-resources'
import type { AppFiles } from '../../../host'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { Logger } from '../../../ports/logger'
import type { WhiteboardProfile } from '../../../ports/whiteboard-profile'
import type { WindowRegistry } from '../../../ports/window-registry'
import { createWhiteboardWatch } from './library'
import { routeWhiteboardLibrary } from './library/routes'
import { routeCanvas } from './routes'
import { createCanvasWatch } from './watch'
import type { CoreContext } from '../core-context'
import { canvasWithContract } from '../../../../shared/plugins/canvas/contract'
import { defineMainPlugin } from '../define'

/** Der Port der Erweiterung (`AppParts.pluginPorts`): Index und Ansichten der Whiteboards im Profil (whiteboards/06). */
interface CanvasPorts {
  whiteboardProfile(file: AppFiles['file'], log: Logger): WhiteboardProfile
}

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface CanvasCore {
  files: EnvironmentFiles
  images: ImageResources
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  log: Logger
  ports: CanvasPorts
  /** Der Ordner der persönlichen Boards im Profil (whiteboards/06). */
  appFiles: Pick<AppFiles, 'file'>
}

export const canvasMain = defineMainPlugin(canvasWithContract, {
  fields: {
    files: true,
    images: true,
    registry: { environmentOf: true },
    scopes: { scopeOf: true },
    log: true,
    ports: { whiteboardProfile: true },
    appFiles: { file: true }
  } satisfies CoreFields<CanvasCore>,
  // Die Wächter gehören dem Bereich der Erweiterung: Abgeschaltet enden sie in allen Fenstern (Q11).
  provides: (context: CoreContext<CanvasCore, Record<never, never>, typeof canvasWithContract>) => {
    const { core, own } = context
    return {
      watch: own(
        createCanvasWatch({
          observeActivity: context.observeActivity,
          files: core.files,
          images: core.images,
          scopeOf: core.scopes.scopeOf,
          log: core.log
        })
      ),
      boards: own(
        createWhiteboardWatch({
          observeActivity: context.observeActivity,
          files: core.files,
          images: core.images,
          scopeOf: core.scopes.scopeOf,
          log: core.log
        })
      ),
      saved(environment: AbsolutePath, canvas: EntryPath): void {
        context.publish('canvas.saved', { environment, canvas })
      }
    }
  },
  routes: (router, { core }, { provided }) => ({
    canvas: routeCanvas(router, core.files, core.registry, core.scopes.scopeOf, core.log, provided),
    whiteboardLibrary: routeWhiteboardLibrary(router, {
      files: core.files,
      stored: core.ports.whiteboardProfile(core.appFiles.file, core.log),
      appFiles: core.appFiles,
      registry: core.registry,
      watch: provided.boards,
      saved: provided.saved
    })
  })
})
