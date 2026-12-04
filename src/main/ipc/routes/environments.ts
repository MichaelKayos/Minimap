/** Anfragen des Bereichs Umgebungen. */
import { BrowserWindow } from 'electron'
import { environments } from '../../../shared/contract/environments'
import {
  chooseEnvironment,
  forgetRecentEnvironment,
  openEnvironment,
  recentEnvironments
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
      openEnvironment(path, BrowserWindow.fromWebContents(sender))
    ),
    router.handle(environments.forget, (path) => forgetRecentEnvironment(path))
  ])
}
