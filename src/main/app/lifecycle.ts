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
import type { Logger } from '../ports/logger'
import { Scope } from '../lifecycle'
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

const hasShutdown = (resource: object): resource is Shutdown => 'shutdown' in resource

/** Die Liste ist ein Bereich (`Scope`); `quitSteps` ist eine Sicht darauf (technik/177). */
class Lifecycle extends Scope {
  /** Ob `dispose` schon lief. */
  get disposed(): boolean {
    return !this.alive
  }

  /** Die Schritte beim Beenden, so wie die Liste jetzt ist: jedes `shutdown`, zuletzt `dispose`. */
  quitSteps = (): QuitStep[] => {
    const shutdowns = [...this.owned]
      .reverse()
      .filter(hasShutdown)
      .map((resource): QuitStep => ({ name: resource.name, run: () => resource.shutdown() }))
    return [...shutdowns, { name: 'dispose', run: this.dispose }]
  }
}

export function createLifecycle(log: Pick<Logger, 'error'>): Lifecycle {
  return new Lifecycle(log)
}
