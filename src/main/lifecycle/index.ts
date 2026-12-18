import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'

/**
 * Ein `Disposable` für viele, das Jüngste zuerst. Wirft eines, laufen die
 * übrigen trotzdem, und der Fehler steht unter `operation` im Protokoll (architecture/89).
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

const releasable = <T extends object>(one: T): one is T & Disposable =>
  'dispose' in one && typeof one.dispose === 'function'

/** Ein Elternbereich, gleich was er sonst hält: Er nimmt einen Bereich an und gibt ihn wieder ab. */
export type ParentScope = Pick<Scope, 'own' | 'disown'>

/**
 * Das eine Besitz-Primitiv (architecture/99): Was `own` bekommt, endet mit dem
 * Bereich, das Jüngste zuerst, nur einmal, Fehler je Eintrag über `disposeAll`;
 * nach dem Ende sofort. Ein Kind (`parent`) endet mit dem Elternbereich oder vorher
 * für sich. Die Methoden sind gebunden, man darf sie weitergeben.
 *
 * `O` ist, was der Bereich hält: sonst nur `Disposable`. Ein Eintrag ohne
 * `dispose` (etwa ein `Shutdown` der App) zählt nur für eine Sicht, etwa die
 * Schritte beim Beenden; der Abbau überspringt ihn.
 */
export class Scope<O extends object = Disposable> implements Disposable {
  /** In der Reihenfolge von `own`. */
  protected readonly owned = new Set<O>()
  private ended = false
  private readonly release: (all: O[]) => void
  private readonly parent: ParentScope | undefined

  constructor(log: Pick<Logger, 'error'>, operation = 'Abbau', parent?: ParentScope) {
    this.release = (all) => disposeAll(all.filter(releasable), log, operation).dispose()
    this.parent = parent
    parent?.own(this)
  }

  get alive(): boolean {
    return !this.ended
  }

  readonly own = <R extends O>(resource: R): R => {
    if (this.ended) this.release([resource])
    else this.owned.add(resource)
    return resource
  }

  /** Für etwas, das vorher von selbst endet. */
  readonly disown = (resource: O): void => void this.owned.delete(resource)

  readonly dispose = (): void => {
    if (this.ended) return
    this.ended = true
    this.parent?.disown(this)
    const all = [...this.owned]
    this.owned.clear()
    this.release(all)
  }
}
