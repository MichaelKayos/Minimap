import type { CoreFields } from '../core-fields'
/**
 * Haupt-Teil des Systemmonitors (erweiterungen/04): Er baut seinen Dienst selbst aus den Ports `processMetrics` und
 * `systemProcesses` und aus Teilen des Kerns; der Zusammenbau kennt den Systemmonitor nicht. Der Dienst misst erst,
 * wenn eine Seite das Abo beginnt (Q17), und mit dem Fenster endet sein Abo. Der Dienst gehört dem Bereich der
 * Erweiterung: Abgeschaltet endet jedes Messen, eingeschaltet entsteht ein neuer Dienst (Q11).
 *
 * `system-monitor.pressure-changed` (architecture/127) entsteht hier: Der Dienst sagt, wenn die Stufe der Last
 * wechselt, die Erweiterung meldet es mit ihrem `scope`. Abgeschaltet misst und meldet sie nichts.
 */
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { Logger } from '../../../ports/logger'
import type { ProcessMetrics } from '../../../ports/process-metrics'
import type { SystemProcesses } from '../../../ports/system-processes'
import type { WindowRegistry } from '../../../ports/window-registry'
import { createSystemMonitor } from '../../../system-monitor'
import type { Terminals } from '../../../terminal'
import { routeMonitor } from '../../routes/monitor'
import type { CoreContext } from '../core-context'
import { systemMonitorWithContract } from '../../../../shared/plugins/system-monitor/contract'
import { defineMainPlugin } from '../define'

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface MonitorCore {
  /** Seine Ports: Nur er braucht sie, darum stehen sie im Bündel der Erweiterungen (erweiterungen/05). */
  ports: {
    processMetrics: ProcessMetrics
    systemProcesses: SystemProcesses
  }
  terminals: Pick<Terminals, 'processTrees' | 'terminalToShow'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage' | 'pageShown'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  log: Pick<Logger, 'error'>
}

export function systemMonitorMain(openMonitor: () => import('../../../diagnostics').MonitorAccess) {
  return defineMainPlugin(systemMonitorWithContract, {
    fields: {
      ports: { processMetrics: true, systemProcesses: true },
      terminals: { processTrees: true, terminalToShow: true },
      registry: { environmentOf: true, focusPage: true, pageShown: true },
      scopes: { scopeOf: true },
      log: { error: true }
    } satisfies CoreFields<MonitorCore>,
    provides: (context: CoreContext<MonitorCore, Record<never, never>, typeof systemMonitorWithContract>) => {
      const { core, own } = context
      return own(
        createSystemMonitor({
          access: own(openMonitor()),
          metrics: core.ports.processMetrics,
          system: core.ports.systemProcesses,
          terminals: core.terminals,
          registry: core.registry,
          scopeOf: core.scopes.scopeOf,
          log: core.log,
          pressureChanged: (level) => void context.publish('system-monitor.pressure-changed', { level })
        })
      )
    },
    routes: (router, _context, { provided }) => ({ monitor: routeMonitor(router, provided) })
  })
}
