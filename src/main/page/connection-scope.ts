/**
 * Bereich einer Verbindung (architecture/112, ADR 0024): alles, was eine
 * Verbindung im Hauptprozess belegt, etwa Terminals, Datei-Wächter, die
 * Vorschau und die Dateiliste der Suche. Schließt die Verbindung, endet ihr
 * Bereich und mit ihm alles darin. Bei einem Fenster heißt das: Es schließt,
 * lädt neu oder stürzt ab. Lädt es neu, beginnt ein neuer Bereich; was das
 * Neuladen überstehen soll (die Shells, terminal/48), liest am Ende
 * `reloading` und hängt sich an den neuen. Nur Fenster laden neu.
 */

import type { ConnectionId } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'
import type { Connection, ConnectionKind, WindowConnection } from '../ports/connection'
import { rateLimit } from '../diagnostics'
import { Scope, type ParentScope } from '../lifecycle'

/** Was im Protokoll steht, wenn beim Beenden etwas scheitert. */
const ENDING: Readonly<Record<ConnectionKind, string>> = {
  window: 'Fenster-Bereich beenden',
  'extension-host': 'Verbindungs-Bereich beenden',
  local: 'Verbindungs-Bereich beenden'
}

/** Mit `parent` ist der Bereich ein Kind des App-Bereichs und endet spätestens mit ihm (architecture/99). */
export class ConnectionScope extends Scope {
  private readonly kind: ConnectionKind

  constructor(log: (operation: string, error: unknown) => void, parent?: ParentScope, kind: ConnectionKind = 'window') {
    super({ error: log }, ENDING[kind], parent)
    this.kind = kind
  }

  private reloaded = false

  /** Der Bereich endet, weil die Seite seines Fensters neu lädt, nicht weil es schließt oder abstürzt. Nur bei Fenstern. */
  get reloading(): boolean {
    return this.reloaded
  }

  /** Endet, weil die Seite neu lädt (`reloading`); eine Verbindung ohne Fenster endet nur. */
  reload(): void {
    if (!this.alive) return
    this.reloaded = this.kind === 'window'
    this.dispose()
  }
}

/** Führt `run` mit einem Signal aus, das mit dem Bereich endet; danach hält der Bereich nichts mehr davon. */
export async function whileOpen<T>(scope: ConnectionScope, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController()
  const end = scope.own({ dispose: () => controller.abort() })
  try {
    return await run(controller.signal)
  } finally {
    scope.disown(end)
  }
}

/**
 * Ein Zustand, den jede Verbindung höchstens einmal hat, etwa ihre Datei-Wächter. Er endet mit seiner Verbindung
 * oder für alle zugleich mit `dispose`, etwa wenn die Erweiterung abgeschaltet wird, der er gehört (erweiterungen/07).
 */
export class WindowPart<D extends Disposable> implements Disposable {
  private readonly values = new WeakMap<ConnectionScope, D>()
  /** Je Teil, der gerade lebt, sein Bereich und wie er dort endet. */
  private readonly live = new Map<Disposable, ConnectionScope>()
  private ended = false

  get alive(): boolean {
    return !this.ended
  }

  of(scope: ConnectionScope, create: () => D): D {
    const existing = this.find(scope)
    if (existing) return existing
    const value = create()
    if (this.ended) {
      value.dispose()
      return value
    }
    const entry: Disposable = {
      dispose: () => {
        this.live.delete(entry)
        this.values.delete(scope)
        value.dispose()
      }
    }
    scope.own(entry)
    if (!scope.alive) return value
    this.values.set(scope, value)
    this.live.set(entry, scope)
    return value
  }

  find(scope: ConnectionScope): D | undefined {
    return scope.alive && !this.ended ? this.values.get(scope) : undefined
  }

  /** Die Teile aller Verbindungen, die gerade leben. */
  all(): D[] {
    return [...this.live.values()].flatMap((scope) => this.find(scope) ?? [])
  }

  dispose(): void {
    this.ended = true
    for (const [entry, scope] of [...this.live]) {
      scope.disown(entry)
      entry.dispose()
    }
  }
}

/** Was `scopeOf` von einer Verbindung braucht. */
type ScopedConnection = Pick<Connection, 'id' | 'kind' | 'isClosed'>

/**
 * Was `track` von der Seite eines Fensters braucht. Die Seite von Electron
 * passt (`adapters/electron/window-connection.ts`). Die Ereignisse bleiben
 * hier: Sie gehören zum Zusammenbau, nicht zum Port.
 */
interface ScopedPage extends Pick<WindowConnection, 'id' | 'kind'> {
  on(event: 'destroyed' | 'render-process-gone' | 'did-navigate', listener: () => void): unknown
}

/** Die Hülle der App, soweit `track` sie braucht: `on` gibt den Abbau des Zuhörers zurück. */
interface ScopedApp {
  on(event: 'web-contents-created', listener: (event: unknown, page: ScopedPage) => void): Disposable
}

/** Die Bereiche aller Verbindungen eines Prozesses; `compose` baut sie einmal und gibt sie weiter. */
export interface ConnectionScopes extends Disposable {
  /** Der Bereich der Verbindung, wie sie gerade ist. */
  scopeOf(connection: ScopedConnection): ConnectionScope
  /** Die Verbindung ist geschlossen. */
  endScopeOf(connection: Pick<Connection, 'id'>): void
  /** `reload`: Die Seite des Fensters lädt neu (`ConnectionScope.reloading`); neu laden kann nur ein Fenster. */
  endScopeOf(connection: Pick<WindowConnection, 'id' | 'kind'>, how?: 'reload'): void
  /**
   * Eine eigene Grenze je Verbindung (etwa Links je Fenster); sie endet mit
   * ihrem Bereich und zählt nach dem Neuladen von vorn.
   */
  rateLimitPerConnection(
    limit: number,
    windowMs: number
  ): (connection: ScopedConnection) => ReturnType<typeof rateLimit>
  /** Beendet den Bereich jeder Seite, sobald sie weg ist oder eine neue Seite lädt. */
  track(app: ScopedApp): Disposable
}

/** Wer nur den Bereich einer Verbindung braucht. */
export type ScopeOf = ConnectionScopes['scopeOf']

/** `log` bekommt jeder Bereich für Fehler beim Beenden; mit `parent` ist jeder ein Kind davon. */
export function createConnectionScopes(
  log: (operation: string, error: unknown) => void,
  parent?: ParentScope
): ConnectionScopes {
  /** Nach der Kennung der Verbindung, nicht nach Objekt; der Eintrag endet mit dem Bereich (`endScopeOf`). */
  const scopes = new Map<ConnectionId, ConnectionScope>()

  function scopeOf(connection: ScopedConnection): ConnectionScope {
    const known = scopes.get(connection.id)
    if (known?.alive) return known
    const scope = new ConnectionScope(log, parent, connection.kind)
    // Eine Verbindung, die schon geschlossen ist, bekommt nichts mehr: Was sie hält,
    // endet sofort, und niemand würde den Eintrag je wieder entfernen.
    if (connection.isClosed()) scope.dispose()
    else scopes.set(connection.id, scope)
    return scope
  }

  /** Erst austragen, dann beenden: Wer beim Ende schon den neuen Bereich braucht, bekommt ihn (terminal/48). */
  function endScopeOf(connection: Pick<Connection, 'id'>, how?: 'reload'): void {
    const scope = scopes.get(connection.id)
    scopes.delete(connection.id)
    if (how === 'reload') scope?.reload()
    else scope?.dispose()
  }

  return {
    scopeOf,
    endScopeOf,
    rateLimitPerConnection(limit, windowMs) {
      const limits = new WindowPart<ReturnType<typeof rateLimit> & Disposable>()
      return (connection) => limits.of(scopeOf(connection), () => ({ ...rateLimit(limit, windowMs), dispose() {} }))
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
