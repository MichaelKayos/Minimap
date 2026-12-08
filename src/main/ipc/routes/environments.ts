/** Anfragen des Bereichs Umgebungen. */
import { BrowserWindow } from 'electron'
import { environments } from '../../../shared/contract/environments'
import {
  chooseEnvironment,
  chooseEnvironmentBeside,
  forgetRecentEnvironment,
  openRecentEnvironment,
  openRecentEnvironmentBeside,
  recentEnvironments,
  restoreRecentEnvironment
} from '../../open-environment'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

export function routeEnvironments(router: AppRouter): Disposable {
  return disposeAll([
    router.handle(environments.recent, () => recentEnvironments()),
    router.handle(environments.choose, (_input, sender) =>
      chooseEnvironment(BrowserWindow.fromWebContents(sender))
    ),
    router.handle(environments.open, (path, sender) =>
      openRecentEnvironment(path, BrowserWindow.fromWebContents(sender))
    ),
    router.handle(environments.openBeside, (path, sender) =>
      openRecentEnvironmentBeside(path, BrowserWindow.fromWebContents(sender))
    ),
    router.handle(environments.chooseBeside, (_input, sender) =>
      chooseEnvironmentBeside(BrowserWindow.fromWebContents(sender))
    ),
    router.handle(environments.forget, (path) => forgetRecentEnvironment(path)),
    router.handle(environments.restore, (entry) => restoreRecentEnvironment(entry))
  ])
}
