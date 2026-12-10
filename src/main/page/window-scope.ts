/**
 * Fenster-Bereich: alles, was eine Seite im Hauptprozess belegt, etwa
 * Terminals, Datei-Wächter, die Vorschau und die Dateiliste der Suche. Ist die
 * Seite weg, weil das Fenster schließt, neu lädt oder abstürzt, endet ihr
 * Bereich und mit ihm alles darin. Lädt sie neu, beginnt ein neuer Bereich;
 * was das Neuladen überstehen soll (die Shells, terminal/48), liest am Ende
 * `reloading` und hängt sich an den neuen.
 */

import type { Disposable } from '../ports/disposable'
import type { Page } from '../ports/page'
import { rateLimit } from '../diagnostics'
import { disposeAll } from '../lifecycle'

export class WindowScope implements Disposable {
  private readonly resources = new Set<Disposable>()
  private ended = false
  private reloaded = false

  private readonly log: (operation: string, error: unknown) => void
  constructor(log: (operation: string, error: unknown) => void) {
    this.log = log
  }

  get alive(): boolean {
    return !this.ended
  }

  /** Der Bereich endet, weil seine Seite neu lädt, nicht weil das Fenster schließt oder abstürzt. */
  get reloading(): boolean {
    return this.reloaded
  }

  /** Endet, weil die Seite neu lädt (`reloading`). */
  reload(): void {
    if (this.ended) return
    this.reloaded = true
    this.dispose()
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
    const all = [...this.resources]
    this.resources.clear()
    disposeAll(all, { error: this.log }, 'Fenster-Bereich beenden').dispose()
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
 * Was `track` von einer Seite braucht. `WebContents` passt. Die Ereignisse
 * bleiben hier: Sie gehören zum Zusammenbau, nicht zum Port.
 */
interface ScopedPage extends Pick<Page, 'id' | 'isDestroyed'> {
  on(event: 'destroyed' | 'render-process-gone' | 'did-navigate', listener: () => void): unknown
}

/** Die Hülle der App, soweit `track` sie braucht: `on` gibt den Abbau des Zuhörers zurück. */
interface ScopedApp {
  on(event: 'web-contents-created', listener: (event: unknown, page: ScopedPage) => void): Disposable
}

/** Die Bereiche aller Seiten eines Prozesses; `compose` baut sie einmal und gibt sie weiter. */
export interface WindowScopes extends Disposable {
  /** Der Bereich der Seite, wie sie gerade ist. */
  scopeOf(page: Pick<Page, 'id' | 'isDestroyed'>): WindowScope
  /** `reload`: Die Seite lädt neu (`WindowScope.reloading`). */
  endScopeOf(page: Pick<Page, 'id'>, how?: 'reload'): void
  /**
   * Eine eigene Grenze je Seite (etwa Links je Fenster); sie endet mit dem
   * Bereich der Seite und zählt nach dem Neuladen von vorn.
   */
  rateLimitPerPage(
    limit: number,
    windowMs: number
  ): (page: Pick<Page, 'id' | 'isDestroyed'>) => ReturnType<typeof rateLimit>
  /** Beendet den Bereich jeder Seite, sobald sie weg ist oder eine neue Seite lädt. */
  track(app: ScopedApp): Disposable
}

/** Wer nur den Bereich einer Seite braucht. */
export type ScopeOf = WindowScopes['scopeOf']

/** `log` bekommt jeder Bereich für Fehler beim Beenden. */
export function createWindowScopes(log: (operation: string, error: unknown) => void): WindowScopes {
  /** Nach `page.id`, nicht nach Objekt; der Eintrag endet mit dem Bereich (`endScopeOf`). */
  const scopes = new Map<number, WindowScope>()

  function scopeOf(page: Pick<Page, 'id' | 'isDestroyed'>): WindowScope {
    const known = scopes.get(page.id)
    if (known?.alive) return known
    const scope = new WindowScope(log)
    // Eine Seite, die schon weg ist, bekommt nichts mehr: Was sie hält, endet sofort,
    // und niemand würde den Eintrag je wieder entfernen.
    if (page.isDestroyed()) scope.dispose()
    else scopes.set(page.id, scope)
    return scope
  }

  /** Erst austragen, dann beenden: Wer beim Ende schon den neuen Bereich braucht, bekommt ihn (terminal/48). */
  function endScopeOf(page: Pick<Page, 'id'>, how?: 'reload'): void {
    const scope = scopes.get(page.id)
    scopes.delete(page.id)
    if (how === 'reload') scope?.reload()
    else scope?.dispose()
  }

  return {
    scopeOf,
    endScopeOf,
    rateLimitPerPage(limit, windowMs) {
      const limits = new WindowPart<ReturnType<typeof rateLimit> & Disposable>()
      return (page) => limits.of(scopeOf(page), () => ({ ...rateLimit(limit, windowMs), dispose() {} }))
    },
    track(app) {
      return app.on('web-contents-created', (_event, page) => {
        const end = (): void => endScopeOf(page)
        page.on('destroyed', end)
        page.on('render-process-gone', end)
        // Erst wenn wirklich eine neue Seite da ist. `did-start-navigation` käme auch
        // bei einer Navigation, die das Fenster gleich verhindert. Nach einem Absturz
        // ist der Bereich schon zu Ende; das Neuladen danach findet keinen mehr.
        page.on('did-navigate', () => endScopeOf(page, 'reload'))
      })
    },
    dispose() {
      const all = [...scopes.values()]
      scopes.clear()
      for (const scope of all) scope.dispose()
    }
  }
}
