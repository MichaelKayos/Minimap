/**
 * Die Ressourcen des Hauptprozesses in einer Liste (technik/163): Was der
 * Zusammenbau anmeldet, bekommt `own()`. Daraus entstehen beide Wege des Abbaus:
 * `dispose()` gibt alles frei, das Jüngste zuerst; `quitSteps()` sind die
 * Schritte beim Beenden der App (`quit-flow.ts`), erst jedes `shutdown()`, dann
 * `dispose()`. Ein neuer Dienst braucht darum nur `own()`.
 *
 * Die Reihenfolge ist die von `own()`, rückwärts: Was später kommt und Früheres
 * nutzt, endet vor ihm. Darum meldet `compose.ts` den PTY-Port vor den Bereichen
 * der Fenster an; die Terminals darin enden so vor dem Port.
 */
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import { disposeAll } from '../lifecycle/dispose-all'
import type { QuitStep } from './quit-flow'

/**
 * Eine Ressource, die beim Beenden vor dem Freigeben etwas zu Ende bringt,
 * etwa eine Aufzeichnung speichert. Gibt `shutdown` ein Versprechen zurück,
 * wartet das Beenden darauf (höchstens die Zeitgrenze des Ablaufs).
 */
export interface Shutdown {
  /** Steht im Protokoll, wenn der Schritt scheitert, etwa `diagnostics.stop`. */
  readonly name: string
  shutdown(): Promise<void> | void
  dispose?(): void
}

type Resource = Disposable | Shutdown

interface Lifecycle extends Disposable {
  /** Nimmt die Ressource in die Liste. Ist der Abbau schon gelaufen, endet sie sofort. */
  own<R extends Resource>(resource: R): R
  /** Ob `dispose` schon lief. */
  readonly disposed: boolean
  /** Die Schritte beim Beenden, so wie die Liste jetzt ist: jedes `shutdown`, zuletzt `dispose`. */
  quitSteps(): QuitStep[]
}

const hasShutdown = (resource: Resource): resource is Shutdown => 'shutdown' in resource
const releasable = (resource: Resource): resource is Disposable => typeof resource.dispose === 'function'

export function createLifecycle(log: Pick<Logger, 'error'>): Lifecycle {
  const owned: Resource[] = []
  let disposed = false

  function dispose(): void {
    if (disposed) return
    disposed = true
    const all = owned.filter(releasable)
    owned.length = 0
    disposeAll(all, log).dispose()
  }

  return {
    own(resource) {
      if (!disposed) owned.push(resource)
      else disposeAll(([resource] as Resource[]).filter(releasable), log).dispose()
      return resource
    },
    get disposed() {
      return disposed
    },
    quitSteps() {
      const shutdowns = [...owned]
        .reverse()
        .filter(hasShutdown)
        .map((resource): QuitStep => ({ name: resource.name, run: () => resource.shutdown() }))
      return [...shutdowns, { name: 'dispose', run: dispose }]
    },
    dispose
  }
}
