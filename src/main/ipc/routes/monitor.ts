/** Der Systemmonitor (systemmonitor/01): Abo des Fensters, solange seine Seite sichtbar ist; „Zeigen“ (02). */
import { monitor } from '../../../shared/contract/monitor'
import type { Disposable } from '../../ports/disposable'
import type { SystemMonitor } from '../../system-monitor'
import type { AppRouter } from '../sender'

export function routeMonitor(
  router: AppRouter,
  systemMonitor: Pick<SystemMonitor, 'watch' | 'unwatch' | 'show'>
): Disposable {
  return router.area(monitor, {
    watch: (_input, sender) => systemMonitor.watch(sender),
    unwatch: (_input, sender) => systemMonitor.unwatch(sender),
    show: ({ terminalId }) => systemMonitor.show(terminalId)
  })
}
