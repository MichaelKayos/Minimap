/**
 * Haupt-Teil des Systemmonitors (erweiterungen/04): Er baut seinen Dienst selbst aus den Ports `processMetrics` und
 * `systemProcesses` und aus Teilen des Kerns; der Zusammenbau kennt den Systemmonitor nicht. Der Dienst misst erst,
 * wenn eine Seite das Abo beginnt (Q17), und mit dem Fenster endet sein Abo. Der Dienst gehört dem Bereich der
 * Erweiterung: Abgeschaltet endet jedes Messen, eingeschaltet entsteht ein neuer Dienst (Q11).
 */
import { systemMonitorPlugin } from '../../../../shared/plugins/system-monitor'
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { Logger } from '../../../ports/logger'
import type { ProcessMetrics } from '../../../ports/process-metrics'
import type { SystemProcesses } from '../../../ports/system-processes'
import type { WindowRegistry } from '../../../ports/window-registry'
import { createSystemMonitor } from '../../../system-monitor'
import type { Terminals } from '../../../terminal'
import { routeMonitor } from '../../routes/monitor'
import { defineMainPlugin } from '../define'

/** Was der Teil aus dem Zusammenbau braucht; `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface MonitorParts {
  /** Seine Ports: Nur er braucht sie, darum stehen sie im Bündel der Erweiterungen (erweiterungen/05). */
  ports: { processMetrics: ProcessMetrics; systemProcesses: SystemProcesses }
  terminals: Pick<Terminals, 'processTrees' | 'terminalToShow'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage' | 'pageShown'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  log: Pick<Logger, 'error'>
}

export const systemMonitorMain = defineMainPlugin(systemMonitorPlugin, {
  provides: (parts: MonitorParts, _used, scope) =>
    scope.own(
      createSystemMonitor({
        metrics: parts.ports.processMetrics,
        system: parts.ports.systemProcesses,
        terminals: parts.terminals,
        registry: parts.registry,
        scopeOf: parts.scopes.scopeOf,
        log: parts.log
      })
    ),
  routes: (router, _parts: MonitorParts, { provided }) => ({ monitor: routeMonitor(router, provided) })
})
