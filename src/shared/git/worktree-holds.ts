/**
 * Was einen Worktree beim Aufräumen und bei „Worktree entfernen …“ hält
 * (worktree-management/18, Spec Q38): freie Sessions beendet Minimap nach der
 * Rückfrage, eine arbeitende, eine, die den Nutzer braucht, und ein offenes
 * Terminal sperren. Dieselbe Regel für Oberfläche und Hauptprozess, damit die
 * Seite nichts anbietet, was der Hauptprozess dann verweigert. Reine
 * Funktionen; Fälle in `fixtures/git/worktree-holds.json`.
 */
import type { SessionId } from '../brands'
import { runsInBackground, type SessionLocation, type SessionStatus } from '../session'

/** Eine Session im Worktree, wie Liste oder Store sie kennen. */
export interface HeldSession {
  id: SessionId
  status?: SessionStatus | undefined
  location?: SessionLocation | undefined
  /** Wird sie gerade fortgesetzt? Dann schreibt gleich ein Prozess in sie, auch wenn sie noch nirgends läuft. */
  resuming?: boolean | undefined
}

/**
 * Wie eine Session den Worktree hält: `ending` frei und im Hintergrund oder in
 * der App, Minimap beendet sie nach der Rückfrage; `blocking` sie arbeitet,
 * braucht den Nutzer, ihr Status ist offen, sie läuft in einem fremden Terminal
 * (das beendet Minimap nie) oder wird fortgesetzt. `undefined`: Sie läuft nicht.
 */
export function sessionHold({ status, location, resuming }: HeldSession): 'ending' | 'blocking' | undefined {
  if (resuming) return 'blocking'
  if (location === 'nowhere') return undefined
  return status === 'free' && runsInBackground(location) ? 'ending' : 'blocking'
}

/**
 * Wie das Beenden einer freien Session vor dem Aufräumen ausging (Q38):
 * `ended` sie läuft nicht mehr (oder lief schon nicht), `working` sie arbeitet
 * inzwischen oder läuft in einem Terminal, `failed` das Beenden scheiterte.
 */
export type EndFree = 'ended' | 'working' | 'failed'

/** Was den Worktree hält: die freien Sessions, die Minimap beenden würde, und was sperrt. */
export interface WorktreeHolds {
  /** Freie Sessions: „Wird beendet“ in der Rückfrage. */
  ending: SessionId[]
  /** Sessions, die sperren: „· 1 Session läuft“. */
  sessions: number
  /** Offene Terminals: „· 1 Terminal offen“. */
  terminals: number
}

/** Die Sessions und Terminals eines Worktrees als `WorktreeHolds`; `starting`: Starts, die dort gerade laufen. */
export function worktreeHolds(sessions: readonly HeldSession[], terminals: number, starting = 0): WorktreeHolds {
  const holds = sessions.map((session) => ({ id: session.id, hold: sessionHold(session) }))
  return {
    ending: holds.filter(({ hold }) => hold === 'ending').map(({ id }) => id),
    sessions: holds.filter(({ hold }) => hold === 'blocking').length + starting,
    terminals
  }
}

/** Sperrt etwas, ohne Rücksicht auf freie Sessions? */
export function blocked({ sessions, terminals }: WorktreeHolds): boolean {
  return sessions > 0 || terminals > 0
}

/**
 * Darf der Hauptprozess nicht weiter? Etwas sperrt, oder eine freie Session
 * stand nicht in der bestätigten Rückfrage (`confirmed`): Minimap beendet nie
 * eine Session, die der Nutzer nicht gesehen hat.
 */
export function heldBack(holds: WorktreeHolds, confirmed: readonly SessionId[]): boolean {
  return blocked(holds) || holds.ending.some((id) => !confirmed.includes(id))
}

/**
 * Hält irgendetwas den Worktree, auch eine freie Session? „Vorbereiten“
 * (worktree-management/20) fragt nicht und beendet nichts: Solange darin eine
 * Session lebt oder ein Terminal offen ist, liefen Kopieren und Befehle unter ihr.
 */
export function heldAtAll({ ending, sessions, terminals }: WorktreeHolds): boolean {
  return ending.length > 0 || sessions > 0 || terminals > 0
}
