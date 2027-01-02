/**
 * Zustand, Ereignisse und Wirkungen des Lebenszyklus der Terminals
 * (`terminal-lifecycle.ts`), dazu die kleinen Helfer, die alle Schritte teilen.
 * `owner` ist überall die Kennung der Verbindung des Fensters (`ConnectionId`,
 * architecture/112), nicht die Nummer seiner Seite; sie bleibt beim Neuladen.
 */
import type { PtyExit, TerminalSize } from '../terminal'
import type { ConnectionId, SessionId } from '../brands'
import type { AttachId } from '../claude/claude-cli'
import type { KillMode, Ending, EndingTimer, EndingEffect } from './terminal-ending'

/** Fängt der Befehl so lange nicht an, wird alles gezeigt, etwa eine Rückfrage der Shell. */
export const SHOW_ALL_AFTER_MS = 10_000
/**
 * So lange hält die App eine Shell oder ein direktes Terminal nach dem Neuladen
 * ihres Fensters, bis die neue Seite sie wieder öffnet; dann enden sie wie beim
 * Schließen (terminal/48, terminal/73, wie VS Code).
 */
export const RECONNECT_WITHIN_MS = 60_000

/** `reconnect`: die Frist einer Shell oder eines direkten Terminals nach dem Neuladen ihres Fensters (terminal/48, terminal/73). */
export type LifecycleTimer = EndingTimer | 'show-all' | 'reconnect'

export interface Waiting {
  /** Unterscheidet zwei Anhängen derselben Session nacheinander. */
  readonly token: number
  readonly owner: ConnectionId
  readonly size?: TerminalSize
}

export interface Attached {
  /** Dieselbe ID wie der Schlüssel, als Marke: `Object.keys` kennt nur `string`. */
  readonly sessionId: SessionId
  readonly attachId?: AttachId | undefined
  readonly pty: number
  /** Die Kennung der Verbindung des Fensters, das das Terminal zeigt. */
  readonly owner: ConnectionId
  readonly started: boolean
  /** Ein direktes Terminal (Codex, Gemini): Die PTY ist der Agent selbst, kein `claude attach` (terminal/73). */
  readonly direct?: true
  /**
   * Nur ein direktes: Das Fenster lädt neu. Bis die neue Seite die Session
   * wieder anhängt, ruht die Eingabe, die Ausgabe geht in den Puffer (terminal/73, terminal/78).
   */
  readonly away?: true
}

export interface Detached {
  readonly sessionId: SessionId
  readonly attachId?: AttachId | undefined
  /**
   * Nachfolgende IDs derselben Session nach `/clear`. Claude Code beendet
   * dabei das alte `claude attach` nicht (terminal/28).
   */
  readonly successors?: readonly SessionId[]
  readonly ending: Ending
  /** Die Wartefrist ist abgelaufen; der Schreiber ist noch ungeklärt. */
  readonly waitExpired?: true
}

/** Ein Terminal ohne Session, das seinem Fenster gehört: Start-Terminal oder Shell. */
export interface Owned {
  readonly owner: ConnectionId
  readonly started: boolean
  /** Ab der Bitte zu enden. */
  readonly ending?: Ending
}

/**
 * Ein Start-Terminal: `claude --bg` im Fenster, bevor es eine Session gibt.
 * Je Fenster läuft eine Nummer des Starts höchstens einmal. Endet er, oder gibt
 * die App ihn verloren, endet der Start mit einem Ergebnis.
 */
export interface Start extends Owned {
  readonly requestId: number
}

/**
 * Eine Shell (terminal/42): ein Terminal ohne Claude im Fenster. Je Fenster
 * läuft eine Nummer höchstens einmal; sie endet mit dem Bereich des Fensters,
 * übersteht aber sein Neuladen (terminal/48).
 */
export interface Shell extends Owned {
  readonly shellId: string
  /** Das Fenster lädt neu: Bis die neue Seite die Shell wieder öffnet, wird ihre Ausgabe nur gehalten. */
  readonly away?: true
  /**
   * Sie endete von selbst, nicht mit Code 0: Sie bleibt mit Puffer und Ende
   * stehen, auch über ein Neuladen, bis ihr Fenster sie schließt (Entscheidung 10).
   */
  readonly exited?: PtyExit
}

export interface Lifecycle {
  /** Die nächste Nummer für eine PTY oder ein Anhängen. */
  readonly nextId: number
  /** Anhängen, die noch auf ihre kurze ID warten, nach Session (T10). */
  readonly attaching: Readonly<Record<string, Waiting>>
  /** Die offenen Terminals, nach Session. */
  readonly attached: Readonly<Record<string, Attached>>
  /** Die getrennten Prozesse, die noch nicht zu Ende sind, nach PTY. */
  readonly ending: Readonly<Record<string, Detached>>
  /** Die Start-Terminals, laufende und endende, nach PTY. */
  readonly starts: Readonly<Record<string, Start>>
  /** Die Shells, offene und endende, nach PTY. */
  readonly shells: Readonly<Record<string, Shell>>
}

export const noTerminals: Lifecycle = { nextId: 1, attaching: {}, attached: {}, ending: {}, starts: {}, shells: {} }

export type LifecycleEvent =
  /** Das Fenster beginnt, die Session anzuhängen; die kurze ID fehlt noch. */
  | { readonly type: 'attach-starting'; readonly sessionId: SessionId; readonly owner: ConnectionId }
  | { readonly type: 'attach-done'; readonly sessionId: SessionId; readonly token: number }
  | {
      readonly type: 'attach'
      readonly sessionId: SessionId
      readonly attachId?: AttachId | undefined
      readonly owner: ConnectionId
      readonly size: TerminalSize
      /** Ein direktes Terminal: Es übersteht das Neuladen seines Fensters (terminal/73). */
      readonly direct?: true
      /** Die Verbindung im Fenster; zählt nur, wenn die neue Seite ein gehaltenes Terminal wieder anhängt. */
      readonly connection?: string
    }
  | {
      readonly type: 'resize'
      readonly sessionId: SessionId
      readonly owner: ConnectionId
      readonly size: TerminalSize
    }
  | {
      readonly type: 'write'
      readonly sessionId: SessionId
      readonly owner: ConnectionId
      readonly data: string
      /** Automatische Eingabe (`terminalForInput`): Sie hält die Sperre `prompt` selbst und kommt durch sie. */
      readonly automated?: true
    }
  /** Das Fenster hat so viele Zeichen der Ausgabe verarbeitet (Flusskontrolle für jede Art, terminal/78). */
  | {
      readonly type: 'ack'
      readonly sessionId: SessionId
      readonly owner: ConnectionId
      readonly chars: number
      readonly connection?: string
    }
  | { readonly type: 'started'; readonly pty: number }
  | { readonly type: 'output'; readonly pty: number; readonly data: string }
  | { readonly type: 'exit'; readonly pty: number; readonly exit: PtyExit; readonly processEnded?: true }
  /**
   * Das Fenster baut das Terminal ab. `movedTo`: Es zog zu dieser neuen ID der
   * Session, etwa nach `/clear` (terminal/28).
   */
  | {
      readonly type: 'detach'
      readonly sessionId: SessionId
      readonly owner: ConnectionId
      readonly movedTo?: SessionId
    }
  /**
   * Der Hauptprozess sah die Session nach `/clear` unter der neuen ID `movedTo`
   * (`clearedFrom`): Ihr `attach` endet, gleich in welchem Fenster, bevor eines
   * für die neue ID startet, auch wenn diese schon offen ist (terminal/32).
   */
  | { readonly type: 'cleared'; readonly sessionId: SessionId; readonly movedTo: SessionId }
  /** Vor dem Beenden der Session: trennen und dem Fenster sagen, warum. */
  | { readonly type: 'force-session'; readonly sessionId: SessionId; readonly pty: number }
  | { readonly type: 'close'; readonly sessionId: SessionId }
  /** Der Bereich des Fensters endet; mit `reload`, weil es neu lädt: Dann bleiben seine Shells und direkten Terminals (terminal/48, terminal/73). */
  | { readonly type: 'detach-window'; readonly owner: ConnectionId; readonly reload?: true }
  /** Die App endet. */
  | { readonly type: 'detach-all' }
  | { readonly type: 'timeout'; readonly pty: number; readonly timer: LifecycleTimer }
  /** Das Fenster startet `claude --bg` in seinem Terminal; ein laufender Start mit derselben Nummer endet. */
  | { readonly type: 'start'; readonly owner: ConnectionId; readonly requestId: number; readonly size: TerminalSize }
  | { readonly type: 'start-write'; readonly owner: ConnectionId; readonly requestId: number; readonly data: string }
  | {
      readonly type: 'start-resize'
      readonly owner: ConnectionId
      readonly requestId: number
      readonly size: TerminalSize
    }
  | { readonly type: 'start-ack'; readonly owner: ConnectionId; readonly requestId: number; readonly chars: number }
  /** Das Fenster verlässt die Bestätigung. */
  | { readonly type: 'start-close'; readonly owner: ConnectionId; readonly requestId: number }
  /** Die App beendet genau diesen Start, etwa sobald der Hinweis bestätigt ist. */
  | { readonly type: 'start-stop'; readonly pty: number }
  /** Das Fenster öffnet eine Shell; läuft die Nummer dort schon, startet nichts, die Flusskontrolle beginnt neu. */
  | {
      readonly type: 'shell-open'
      readonly awaitView?: true
      readonly owner: ConnectionId
      readonly shellId: string
      readonly size: TerminalSize
      readonly connection?: string
    }
  | {
      readonly type: 'shell-write'
      readonly owner: ConnectionId
      readonly shellId: string
      readonly data: string
      readonly connection?: string
    }
  | {
      readonly type: 'shell-resize'
      readonly owner: ConnectionId
      readonly shellId: string
      readonly size: TerminalSize
      readonly connection?: string
    }
  /** Das Fenster hat so viele Zeichen der Ausgabe verarbeitet (Flusskontrolle, `output-flow.ts`). */
  | {
      readonly type: 'shell-ack'
      readonly owner: ConnectionId
      readonly shellId: string
      readonly chars: number
      readonly connection?: string
    }
  /** Das Fenster schließt die Shell (terminal/43): Eine offene endet wie beim Schließen des Fensters, eine beendete fällt heraus. */
  | { readonly type: 'shell-close'; readonly owner: ConnectionId; readonly shellId: string }

export type LifecycleEffect =
  /** Ohne `sessionId`: ein Start-Terminal oder eine Shell. */
  | { readonly kind: 'spawn'; readonly sessionId?: SessionId; readonly pty: number; readonly size: TerminalSize }
  | { readonly kind: 'write'; readonly pty: number; readonly data: string; readonly connection?: string }
  | { readonly kind: 'resize'; readonly pty: number; readonly size: TerminalSize; readonly connection?: string }
  | { readonly kind: 'kill'; readonly pty: number; readonly mode: KillMode }
  | { readonly kind: 'set-timer'; readonly pty: number; readonly timer: LifecycleTimer; readonly ms: number }
  | { readonly kind: 'clear-timer'; readonly pty: number; readonly timer: LifecycleTimer }
  /** Ausgabe durch den Filter der Startmarke zum Fenster. */
  | { readonly kind: 'show'; readonly pty: number; readonly data: string }
  /** Das vor der Startmarke Zurückgehaltene doch zeigen. */
  | { readonly kind: 'show-held'; readonly pty: number }
  /** Danach zeigt das Fenster von dieser PTY nichts mehr. */
  | { readonly kind: 'end-output'; readonly pty: number }
  | {
      readonly kind: 'report-exit'
      readonly pty: number
      readonly sessionId: SessionId
      readonly exit: PtyExit
      readonly stopping?: true
    }
  /** Eine Session ging in der App auf oder zu; `exitedId`, wenn ihr `attach` von selbst endete. */
  | { readonly kind: 'changed'; readonly exitedId?: SessionId }
  /** `elsewhere`: Ein anderes Fenster zeigt sie. `ending`: Ihr letztes `attach` endet noch. */
  | { readonly kind: 'refused'; readonly reason: 'elsewhere' | 'ending' }
  | { readonly kind: 'settled'; readonly pty: number }
  | { readonly kind: 'lost'; readonly pty: number }
  /** Der Start ist zu Ende; ohne `exit`, wenn die App den Prozess verloren gab. */
  | { readonly kind: 'start-ended'; readonly pty: number; readonly exit?: PtyExit }
  /** Die Shell endete von selbst; ihr Fenster erfährt es. Kein `changed`: Eine Shell ist keine Session. */
  | { readonly kind: 'shell-exit'; readonly pty: number; readonly exit: PtyExit }
  /** Das Fenster des Terminals hat `chars` Zeichen verarbeitet; die PTY liest vielleicht weiter (jede Art, terminal/78). */
  | { readonly kind: 'acked'; readonly pty: number; readonly chars: number; readonly connection?: string }
  /**
   * Das Fenster öffnet die Shell, die es zeigt, erneut (sein Terminal wurde neu aufgebaut): Was das alte
   * Terminal nicht bestätigt hat, zählt nicht mehr. Dieselbe Flusskontrolle (`reset`) wie `away` und `replay`.
   */
  | { readonly kind: 'shell-reopened'; readonly pty: number; readonly connection?: string }
  /** Ausgabe einer Shell oder eines direkten Terminals, deren Fenster neu lädt: nur in den Puffer, nicht ans Fenster (terminal/78). */
  | { readonly kind: 'hold'; readonly pty: number; readonly data: string }
  /** Das Fenster einer Shell oder eines direkten Terminals lädt neu: Was es noch nicht bestätigt hat, zählt nicht mehr (Flusskontrolle). */
  | { readonly kind: 'away'; readonly pty: number }
  /**
   * Die neue Seite öffnet die Shell wieder oder hängt das direkte Terminal wieder an
   * (terminal/73, terminal/78): Ausgabe und Ende gehen an ihre Verbindung, sie bekommt den Puffer als Ausgabe.
   */
  | { readonly kind: 'replay'; readonly pty: number; readonly rows?: number; readonly connection?: string }

/** Ein Ereignis dieser Art. */
export type Of<K extends LifecycleEvent['type']> = Extract<LifecycleEvent, { type: K }>

export interface LifecycleStep {
  readonly state: Lifecycle
  readonly effects: readonly LifecycleEffect[]
}

export const same = (state: Lifecycle): LifecycleStep => ({ state, effects: [] })

export function without<T>(record: Readonly<Record<string, T>>, key: string | number): Record<string, T> {
  const { [key]: _gone, ...rest } = record
  return rest
}

/** Die Wirkungen des Beendens, für diese PTY. */
export function forPty(pty: number, effects: readonly EndingEffect[]): LifecycleEffect[] {
  return effects.map((effect) => ({ ...effect, pty }))
}
