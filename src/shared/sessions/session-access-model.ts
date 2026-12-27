/** Zustand, Ereignisse und Wirkungen für den Zugang zu einer Session. */
import type { AttachId } from '../claude/claude-cli'
import type { PathPlatform } from '../path-containment'
import type { TerminalSize } from '../terminal'
import type { Lifecycle, LifecycleEffect, LifecycleEvent } from '../terminal/terminal-lifecycle'
import type { ConnectionId, SessionId } from '../brands'
import { noTerminals } from '../terminal/terminal-lifecycle'

export const noAccess: SessionAccess = {
  terminals: noTerminals,
  starts: {},
  reserved: {},
  resuming: {},
  stopping: {},
  rounds: {},
  typing: {},
  attaching: {}
}

/** Ein Start einer neuen Session (`claude --bg`), bis sein Ergebnis da ist. */
interface Start {
  readonly owner: ConnectionId
  readonly environment: string
  /** Die Worktrees der Umgebung, wo sie auch liegen (worktree-management/08): Auch dort kann die Session arbeiten. */
  readonly folders?: readonly string[]
  readonly platform: PathPlatform
}

/** Nur aus dem geprüften Start im Hauptprozess. Bei neuem Nachschlagen entfällt der Nachweis. */
export interface LaunchContext {
  readonly root: string
  readonly cwd: string
  readonly model?: string | undefined
}

export interface StartedJob {
  readonly id: SessionId
  readonly attachId?: AttachId | undefined
  /** Direkte PTY-Session ohne Hintergrund-Attach. */
  readonly direct?: true | undefined
  readonly launch?: LaunchContext
}

/** Eine neue Session, die nur ihr Fenster anhängen darf, mit der kurzen ID aus dem Start oder direktem PTY. */
interface Reservation {
  readonly launch?: LaunchContext
  readonly owner: ConnectionId
  readonly attachId?: AttachId | undefined
  readonly direct?: true | undefined
}

/**
 * Ein Fortsetzen. `waiting`: Ein `attach` der Session endet noch; erst danach
 * läuft es. `done`: Das Ergebnis ist da, die Session bleibt dem Fenster, bis
 * es sie anhängt.
 */
export interface Resume {
  readonly id: number
  /** Dieselbe ID wie der Schlüssel, als Marke: `Object.entries` kennt nur `string`. */
  readonly sessionId: SessionId
  readonly owner: ConnectionId
  readonly stage: 'waiting' | 'running' | 'done'
  /** Die PTYs, deren Ende es abwartet. */
  readonly ending: readonly number[]
  /** Nur für eine gestoppte Session: `claude attach` mit dieser ID weckt sie. */
  readonly attachId?: AttachId
  /** Direkte PTY-Session ohne Hintergrund-Attach. */
  readonly direct?: true | undefined
  /** Die Seite, die fortsetzen wollte, ist weg. Danach bleibt nichts reserviert. */
  readonly abandoned?: true
}

/** `over`: abgewiesen; es wartet nur noch auf sein Ende (`attach-end`). */
export type AttemptPhase = 'starts' | 'resumes' | 'stop' | 'lookup' | 'check' | 'ending' | 'ready' | 'over'

/** Ein Anhängen, von der Anfrage bis zum Ergebnis. */
export interface Attempt {
  readonly sessionId: SessionId
  readonly owner: ConnectionId
  readonly connection?: string
  /** Die Nummer im Lebenszyklus der Terminals: Größen bis zum Start gelten dort. */
  readonly token: number
  readonly phase: AttemptPhase
  /** Die Starts, auf die es wartet (die beim Fragen liefen). */
  readonly starts: readonly number[]
  /** Die Fortsetzen, auf die es wartet. */
  readonly resumes: readonly number[]
  /** Die endenden PTYs der Session, auf die es wartet. */
  readonly ending: readonly number[]
  readonly attachId?: AttachId | undefined
  readonly direct?: true | undefined
  /** Die kurze ID kam aus einem eigenen Start oder Fortsetzen. */
  readonly own?: true | undefined
  readonly launch?: LaunchContext | undefined
  /** Die Reservierung aus dem Fortsetzen, die dieses Anhängen hält. */
  readonly resumeClaim?: number
  /** Die Runde des Beendens, als das Anhängen angefragt wurde. */
  readonly beganDuring: number
  /** Zuordnung der Antworten zur aktuellen Abfrage und Prüfung. */
  readonly generation: number
}

export interface SessionAccess {
  readonly terminals: Lifecycle
  readonly starts: Readonly<Record<string, Start>>
  readonly reserved: Readonly<Record<string, Reservation>>
  /** Nach Session: je Session ein Fortsetzen. */
  readonly resuming: Readonly<Record<string, Resume>>
  /** Die Sessions, die gerade beendet werden. */
  readonly stopping: Readonly<Record<string, true>>
  /** Je Session, wie oft ein Beenden begonnen hat. */
  readonly rounds: Readonly<Record<string, number>>
  /** Nur eine automatisierte Eingabe je Terminal. */
  readonly typing: Readonly<Record<string, 'rename' | 'prompt'>>
  /** Die Anhängen, nach Nummer. */
  readonly attaching: Readonly<Record<string, Attempt>>
}

export type AccessEvent =
  /** Ein Ereignis des Lebenszyklus der Terminals. */
  | { readonly type: 'terminal'; readonly event: LifecycleEvent }
  | {
      readonly type: 'start-begin'
      readonly start: number
      readonly owner: ConnectionId
      readonly environment: string
      /** Die Ordner der Worktrees der Umgebung; fehlt ohne Git. */
      readonly folders?: readonly string[]
      readonly platform: PathPlatform
    }
  /** Ohne `session`: gescheitert, oder ihr Fenster ist schon zu. */
  | {
      readonly type: 'start-done'
      readonly start: number
      readonly session?: StartedJob
    }
  | {
      readonly type: 'resume-begin'
      readonly resume: number
      readonly sessionId: SessionId
      readonly owner: ConnectionId
    }
  /** `keep`: Die Session bleibt dem Fenster reserviert (gelungen, Seite noch da). */
  | {
      readonly type: 'resume-done'
      readonly resume: number
      readonly sessionId: SessionId
      readonly keep: boolean
      readonly attachId?: AttachId
      readonly direct?: true
    }
  | { readonly type: 'stop-begin'; readonly sessionId: SessionId }
  | { readonly type: 'stop-done'; readonly sessionId: SessionId; readonly stopped?: true }
  | { readonly type: 'prompt-begin'; readonly sessionId: SessionId }
  | { readonly type: 'prompt-done'; readonly sessionId: SessionId }
  | { readonly type: 'rename-begin'; readonly sessionId: SessionId }
  | { readonly type: 'rename-done'; readonly sessionId: SessionId }
  /** `environment`: die Umgebung des Fensters, wenn bekannt; `folders`: die Ordner ihrer Worktrees. */
  | {
      readonly type: 'attach-begin'
      readonly attempt: number
      readonly sessionId: SessionId
      readonly owner: ConnectionId
      readonly connection?: string
      readonly environment?: string
      readonly folders?: readonly string[]
    }
  /** Die kurze ID ist nachgeschlagen (auch: nicht gefunden). */
  | {
      readonly type: 'looked-up'
      readonly attempt: number
      readonly generation: number
      readonly attachId?: AttachId
      readonly failed?: true
    }
  /** Die Prüfungen des Aufrufers sind beendet. */
  | { readonly type: 'checked'; readonly attempt: number; readonly generation: number; readonly failed?: true }
  /** Letzte Freigabe mit der geprüften Anfrage; Zustand und Spawn werden gemeinsam entschieden. */
  | {
      readonly type: 'attach-admit'
      readonly attempt: number
      readonly generation: number
      readonly attachId?: AttachId | undefined
      readonly size: TerminalSize
    }
  /** Das Anhängen ist zu Ende, mit oder ohne PTY. */
  | { readonly type: 'attach-end'; readonly attempt: number }
  /** Die Oberfläche hat diese Verbindung abgebaut, bevor sie eine PTY bekam. */
  | {
      readonly type: 'attach-cancel'
      readonly sessionId: SessionId
      readonly owner: ConnectionId
      readonly connection: string
    }
  /** Der Bereich des Fensters endet (Schließen, Absturz, Neuladen); `reload`: Es lädt neu, seine Shells bleiben (terminal/48). */
  | { readonly type: 'window-gone'; readonly owner: ConnectionId; readonly reload?: true }

export type AccessOwnEffect =
  /** Die kurze ID nachschlagen; `attachId`, wenn sie aus Start oder Fortsetzen schon feststeht. */
  | {
      readonly kind: 'look-up'
      readonly attempt: number
      readonly generation: number
      readonly attachId?: AttachId
      readonly direct?: true
    }
  /** Prüfen; `own`: Das Fenster hat die Session selbst gestartet oder fortgesetzt. */
  | {
      readonly kind: 'check'
      readonly launch?: LaunchContext
      readonly attempt: number
      readonly generation: number
      readonly attachId?: AttachId
      readonly direct?: true
      readonly own: boolean
    }
  /** Der Ausführer darf mit dem geprüften Kontext um die Freigabe bitten. */
  | { readonly kind: 'ready'; readonly attempt: number; readonly generation: number }
  | { readonly kind: 'attach-admitted' }
  /** Die aktuelle Prüfung ist gescheitert. */
  | { readonly kind: 'attach-rejected' }
  /** Nicht anhängen: Die Reservierung, das Beenden oder der Fensterbereich hat Vorrang. */
  | {
      readonly kind: 'denied'
      readonly attempt: number
      readonly reason: 'reserved' | 'resuming' | 'gone' | 'stopped' | 'cleared' | 'busy'
    }
  | { readonly kind: 'resume-run'; readonly resume: number; readonly sessionId: SessionId }
  | { readonly kind: 'resume-cancelled'; readonly resume: number; readonly sessionId: SessionId }
  | { readonly kind: 'resume-joined'; readonly resume: number; readonly sessionId: SessionId }
  /** `elsewhere`: Ein anderes Fenster setzt sie fort. `attached`: Sie ist in der App offen. */
  | {
      readonly kind: 'resume-refused'
      readonly sessionId: SessionId
      readonly reason: 'elsewhere' | 'attached' | 'busy'
    }
  | { readonly kind: 'stop-run'; readonly sessionId: SessionId }
  | { readonly kind: 'stop-joined'; readonly sessionId: SessionId }
  | { readonly kind: 'stop-refused'; readonly sessionId: SessionId }
  | { readonly kind: 'prompt-refused'; readonly sessionId: SessionId }
  | { readonly kind: 'rename-refused'; readonly sessionId: SessionId }

export type AccessEffect = LifecycleEffect | AccessOwnEffect

/** Ein Ereignis dieser Art. */
export type Of<K extends AccessEvent['type']> = Extract<AccessEvent, { type: K }>

export interface AccessStep {
  readonly state: SessionAccess
  readonly effects: readonly AccessEffect[]
}
