/** Anfragen des Bereichs Canvas. */
import { canvas } from '../../../shared/contract/canvas'
import { saveCanvas } from '../../explorer/canvas-file'
import { showCanvas, watchFilesOf } from '../../explorer/canvas-watch'
import { windowRegistry } from '../../window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathOf } from './window'

export function routeCanvas(router: AppRouter): Disposable {
  return disposeAll([
    router.on(canvas.show, ({ slot, path }, sender) => {
      const environment = windowRegistry().environmentOf(sender)
      if (environment) showCanvas(environment.path, slot, path, sender)
    }),
    router.on(canvas.watchFiles, ({ slot, canvasPath, files }, sender) => {
      const environment = windowRegistry().environmentOf(sender)
      if (environment) watchFilesOf(environment.path, slot, canvasPath, files, sender)
    }),
    router.handle(canvas.save, ({ path, baseHash, text, create }, sender) =>
      saveCanvas(environmentPathOf(sender), path, baseHash, text, create ?? false)
    )
  ])
}
