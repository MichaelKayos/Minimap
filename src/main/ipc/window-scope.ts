/**
 * Fenster-Bereich: alles, was eine Seite im Hauptprozess belegt, etwa
 * Terminals, Datei-Wächter, die Vorschau und die Dateiliste der Suche. Ist die
 * Seite weg, weil das Fenster schließt, neu lädt oder abstürzt, endet ihr
 * Bereich und mit ihm alles darin. Lädt sie neu, beginnt ein neuer Bereich.
 */

import { logError } from '../logger'
import type { Page } from '../ports/page'

export interface Disposable {
  dispose(): void
}

export class WindowScope implements Disposable {
  private readonly resources = new Set<Disposable>()
  private ended = false

  constructor(private readonly log: (operation: string, error: unknown) => void) {}

  get alive(): boolean {
    return !this.ended
  }

  /** Endet mit dem Bereich. Ist er schon zu Ende, endet es sofort. */
  own<D extends Disposable>(resource: D): D {
    if (this.ended) resource.dispose()
    else this.resources.add(resource)
    return resource
  }

  /** Für etwas, das vorher von selbst endet. */
  disown(resource: Disposable): void {
    this.resources.delete(resource)
  }

  dispose(): void {
    if (this.ended) return
    this.ended = true
    const all = [...this.resources].reverse()
    this.resources.clear()
    for (const resource of all) {
      try {
        resource.dispose()
      } catch (error) {
        this.log('Fenster-Bereich beenden', error)
      }
    }
  }
}

/** Ein Zustand, den jedes Fenster höchstens einmal hat, etwa seine Datei-Wächter. */
export class WindowPart<D extends Disposable> {
  private readonly values = new WeakMap<WindowScope, D>()

  of(scope: WindowScope, create: () => D): D {
    const existing = this.find(scope)
    if (existing) return existing
    const value = scope.own(create())
    if (scope.alive) this.values.set(scope, value)
    return value
  }

  find(scope: WindowScope): D | undefined {
    return scope.alive ? this.values.get(scope) : undefined
  }
}

/**
 * Was `trackWindowScopes` von einer Seite braucht. `WebContents` passt. Die
 * Ereignisse bleiben hier: Sie gehören zum Zusammenbau, nicht zum Port.
 */
interface ScopedPage extends Pick<Page, 'isDestroyed'> {
  on(event: 'destroyed' | 'render-process-gone' | 'did-navigate', listener: () => void): unknown
}

const scopes = new WeakMap<object, WindowScope>()
let logScopeError: (operation: string, error: unknown) => void = logError

/** Der Bereich der Seite, wie sie gerade ist. */
export function scopeOf(page: Pick<Page, 'isDestroyed'>): WindowScope {
  let scope = scopes.get(page)
  if (!scope || !scope.alive) {
    scope = new WindowScope(logScopeError)
    // Eine Seite, die schon weg ist, bekommt nichts mehr: Was sie hält, endet sofort.
    if (page.isDestroyed()) scope.dispose()
    scopes.set(page, scope)
  }
  return scope
}

export function endScopeOf(page: object): void {
  scopes.get(page)?.dispose()
  scopes.delete(page)
}

/** Beendet den Bereich jeder Seite, sobald sie weg ist oder eine neue Seite lädt. */
export function trackWindowScopes(
  app: { on(event: 'web-contents-created', listener: (event: unknown, page: ScopedPage) => void): unknown },
  log: (operation: string, error: unknown) => void
): void {
  logScopeError = log
  app.on('web-contents-created', (_event, page) => {
    const end = (): void => endScopeOf(page)
    page.on('destroyed', end)
    page.on('render-process-gone', end)
    // Erst wenn wirklich eine neue Seite da ist. `did-start-navigation` käme auch
    // bei einer Navigation, die das Fenster gleich verhindert.
    page.on('did-navigate', end)
  })
}
