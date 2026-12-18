/** Anfragen des Bereichs Canvas. */
import { canvas } from '../../../../shared/contract/canvas'
import { saveCanvas } from './file'
import type { CanvasWatch } from './watch'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { Logger } from '../../../ports/logger'
import type { AppRouter } from '../../sender'
import type { Disposable } from '../../../ports/disposable'
import type { ScopeOf } from '../../../page/connection-scope'
import { environmentPathIn } from '../../routes/window'

export function routeCanvas(
  router: AppRouter,
  files: EnvironmentFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  log: Pick<Logger, 'error'>,
  canvases: CanvasWatch
): Disposable {
  const environmentPathOf = environmentPathIn(registry)
  return router.area(canvas, {
    show: ({ slot, path }, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) canvases.showCanvas(environment.path, slot, path, sender)
    },
    watchFiles: ({ slot, canvasPath, files: paths }, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) canvases.watchFilesOf(environment.path, slot, canvasPath, paths, sender)
    },
    save: ({ path, baseHash, text, create }, sender) =>
      saveCanvas(files, environmentPathOf(sender), path, baseHash, text, create ?? false)
  })
}
