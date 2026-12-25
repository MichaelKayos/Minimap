/**
 * Der Stand einer neuen Session, solange sie noch keine ID hat, und was ihr Start davon dem Hauptprozess
 * schickt. Halten tut ihn der Store `terminals`; ändern `stores/new-session.ts` und seine Teile.
 */
import type { SessionId } from '../../../shared/brands'
import type { Failure } from '../../../shared/failure'
import type { StartScreen } from '../../../shared/terminal'
import type { api } from '../app/api'
import { terminalRequest, type LaunchRequest, type SessionLink } from './dialog-preset'
import type * as steps from './start-steps'

/** Die neue Session ohne ID: ihr Start, ihr Aufbau und ihr Fehler. */
export interface NewSessionState {
  requestId: number
  request?: LaunchRequest | undefined
  failure?: Failure
  /** Der Start läuft in einem Terminal, in dem Claude Code selbst nach einer Bestätigung fragt. */
  inTerminal?: boolean
  /** Die Schritte bis hierher. Mit der ID gehen sie an `builds`. */
  build: steps.Build
  /** Aus einem Ticket oder Feature gestartet: Erst nach dem Start wird die Session verknüpft. */
  ticket?: SessionLink | undefined
  /** Ziel außerhalb des Hauptbereichs nach der Bestätigung im Terminal. */
  onStarted?: ((id: SessionId) => void) | undefined
  /** Die Befehle der Vorbereitung, nach denen der Start fragt (Q34); „Ausführen“ lässt genau sie zu. */
  setup?: string[] | undefined
  /** Der halb angelegte Worktree (worktree-management/17): „Entfernen“ und „Erneut anlegen“ entfernen ihn. */
  incomplete?: string | undefined
  /** Solange der Auftrag erst entsteht (worktree-management/21): „Erneut versuchen“ beginnt damit von vorn. */
  again?: (() => Promise<void>) | undefined
}

/** Was der Start bekommt: die Anfrage, im Terminal dazu dessen Größe und Verbindung (terminal/77). */
export function startInput(state: NewSessionState, terminal?: StartScreen): Parameters<typeof api.newSession.start>[0] {
  return {
    request: terminalRequest(state.request),
    requestId: state.requestId,
    terminal: terminal?.size,
    ...(terminal?.connection !== undefined && { connection: terminal.connection })
  }
}
