/** Anfragen des Bereichs Canvas. */
import { canvas } from '../../../shared/contract/canvas'
import { saveCanvas } from '../../explorer/canvas-file'
import { showCanvas, watchFilesOf } from '../../explorer/canvas-watch'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../page/window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathIn } from './window'

export function routeCanvas(
  router: AppRouter,
  files: EnvironmentFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  log: Pick<Logger, 'error'>
): Disposable {
  const environmentPathOf = environmentPathIn(registry)
  return disposeAll([
    router.on(canvas.show, ({ slot, path }, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) showCanvas(files, environment.path, slot, path, sender, log)
    }),
    router.on(canvas.watchFiles, ({ slot, canvasPath, files: paths }, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) watchFilesOf(files, environment.path, slot, canvasPath, paths, sender, log)
    }),
    router.handle(canvas.save, ({ path, baseHash, text, create }, sender) =>
      saveCanvas(files, environmentPathOf(sender), path, baseHash, text, create ?? false)
    )
  ])
}
