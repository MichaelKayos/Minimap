/** Anfragen des Bereichs Umgebungen. */
import { environments } from '../../../shared/contract/environments'
import type { EnvironmentOpener } from '../../environment/open-environment'
import type { Logger } from '../../ports/logger'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'

export function routeEnvironments(
  router: AppRouter,
  opener: EnvironmentOpener,
  log: Pick<Logger, 'error'>
): Disposable {
  const {
    chooseEnvironment,
    chooseEnvironmentBeside,
    forgetRecentEnvironment,
    openRecentEnvironment,
    openRecentEnvironmentBeside,
    recentEnvironments,
    refreshMissing,
    restoreRecentEnvironment
  } = opener
  return router.area(environments, {
    recent: () => {
      // Die Liste kommt sofort; fehlende Ordner meldet `refreshMissing` danach.
      void refreshMissing().catch((error: unknown) => log.error('Ordner der Umgebungen prüfen', error))
      return recentEnvironments()
    },
    choose: (_input, sender) => chooseEnvironment(sender),
    open: (path, sender) => openRecentEnvironment(path, sender),
    openBeside: (path, sender) => openRecentEnvironmentBeside(path, sender),
    chooseBeside: (_input, sender) => chooseEnvironmentBeside(sender),
    forget: (path) => forgetRecentEnvironment(path),
    restore: (entry) => restoreRecentEnvironment(entry)
  })
}
