import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'

/**
 * Ein `Disposable` für viele, das Jüngste zuerst. Wirft eines, laufen die
 * übrigen trotzdem, und der Fehler steht unter `operation` im Protokoll (technik/163).
 */
export function disposeAll(all: readonly Disposable[], log: Pick<Logger, 'error'>, operation = 'Abbau'): Disposable {
  return {
    dispose() {
      for (const one of [...all].reverse()) {
        try {
          one.dispose()
        } catch (error) {
          log.error(operation, error)
        }
      }
    }
  }
}

/** Was ein Bereich hält; ohne `dispose` zählt es nur für eine Sicht, etwa die Schritte beim Beenden. */
type Owned = object

const releasable = (one: Owned): one is Disposable => 'dispose' in one && typeof one.dispose === 'function'

/**
 * Das eine Besitz-Primitiv (technik/174): Was `own` bekommt, endet mit dem
 * Bereich, das Jüngste zuerst, nur einmal, Fehler je Eintrag über `disposeAll`;
 * nach dem Ende sofort. Ein Kind (`parent`) endet mit dem Elternbereich oder vorher
 * für sich. Die Methoden sind gebunden, man darf sie weitergeben.
 */
export class Scope implements Disposable {
  /** In der Reihenfolge von `own`. */
  protected readonly owned = new Set<Owned>()
  private ended = false
  private readonly release: (all: Owned[]) => void
  private readonly parent: Scope | undefined

  constructor(log: Pick<Logger, 'error'>, operation = 'Abbau', parent?: Scope) {
    this.release = (all) => disposeAll(all.filter(releasable), log, operation).dispose()
    this.parent = parent
    parent?.own(this)
  }

  get alive(): boolean {
    return !this.ended
  }

  readonly own = <R extends Owned>(resource: R): R => {
    if (this.ended) this.release([resource])
    else this.owned.add(resource)
    return resource
  }

  /** Für etwas, das vorher von selbst endet. */
  readonly disown = (resource: Owned): void => void this.owned.delete(resource)

  readonly dispose = (): void => {
    if (this.ended) return
    this.ended = true
    this.parent?.disown(this)
    const all = [...this.owned]
    this.owned.clear()
    this.release(all)
  }
}
