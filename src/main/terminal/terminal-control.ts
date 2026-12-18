/**
 * Der eine Weg in ein Terminal (terminal/76, ADR 0026 Q40): Schreiben, Größe
 * ändern, Quittung und Schließen, für jede Art mit denselben Funktionen. Jede wird
 * ein Ereignis für `nextAccess` mit dem Fenster, das fragt; ob es das Terminal
 * besitzt und was daraus an der PTY folgt, entscheidet der Lebenszyklus
 * (`shared/terminal/terminal-lifecycle.ts`), ausgeführt von `dispatch` in
 * `terminals.ts`. Die Routen (`terminal.*`, terminal/77) nennen das Terminal
 * mit seiner `TerminalId`; daraus wird hier die Art und ihr Schlüssel im
 * Lebenszyklus (`targetOf`). Aus `terminals.ts` ausgelagert wie `shellAccess`.
 */
import type { SessionId, TerminalId } from '../../shared/brands'
import type { AccessEffect, AccessEvent } from '../../shared/sessions/session-access'
import type { Lifecycle, LifecycleEvent } from '../../shared/terminal/terminal-lifecycle'
import type { TerminalSize } from '../../shared/terminal'
import type { WindowConnection } from '../ports/connection'
import { ptyOfTerminal } from './terminal-ids'

/**
 * Welches Terminal gemeint ist, mit dem Schlüssel seiner Art im Lebenszyklus.
 * `session`: das Terminal der Session (Anhängen oder direkt); seine
 * `connection` zählt beim Schließen und bei der Quittung. `shell`: eine Shell, mit ihrer
 * Verbindung (terminal/48). `start`: das Start-Terminal `requestId`.
 */
export type TerminalTarget =
  | { kind: 'session'; sessionId: SessionId; connection?: string | undefined }
  | { kind: 'shell'; shellId: string; connection?: string | undefined }
  | { kind: 'start'; requestId: number }

/**
 * Ein Terminal, wie die Routen es nennen (`TerminalId` mit der Verbindung des
 * Fensters), oder, im Kern, gleich mit seinem Schlüssel.
 */
type TerminalRef = { terminalId: TerminalId; connection?: string | undefined } | TerminalTarget

/** Die Art und der Schlüssel des Terminals mit dieser Kennung; `undefined`, wenn der Lebenszyklus es nicht kennt. */
export function targetOf(
  lifecycle: Lifecycle,
  terminalId: TerminalId,
  connection?: string
): TerminalTarget | undefined {
  const pty = ptyOfTerminal(terminalId)
  if (pty === undefined) return undefined
  const shell = lifecycle.shells[pty]
  if (shell) return { kind: 'shell', shellId: shell.shellId, connection }
  const start = lifecycle.starts[pty]
  if (start) return { kind: 'start', requestId: start.requestId }
  const session = Object.values(lifecycle.attached).find((open) => open.pty === pty)
  return session && { kind: 'session', sessionId: session.sessionId, connection }
}

/** Die Verbindung, nur wenn es eine gibt: Die Ereignisse kennen kein `undefined` dafür. */
const viaConnection = (connection: string | undefined) => (connection !== undefined ? { connection } : {})

/**
 * Eine Shell eines Agenten (`shell.startAgent`) nimmt nur etwas von der
 * Verbindung an, die sie zuletzt geöffnet hat; ohne Verbindung nichts.
 */
const refusesWithout = (target: TerminalTarget): boolean =>
  target.kind === 'shell' && target.shellId.startsWith('agent-') && target.connection === undefined

export function terminalControl(
  dispatch: (event: AccessEvent) => readonly AccessEffect[],
  dispatchTerminal: (event: LifecycleEvent) => unknown,
  attachedConnection: (sessionId: SessionId) => string | undefined,
  lifecycle: () => Lifecycle
) {
  const resolve = (ref: TerminalRef): TerminalTarget | undefined => {
    const target = 'terminalId' in ref ? targetOf(lifecycle(), ref.terminalId, ref.connection) : ref
    return target && !refusesWithout(target) ? target : undefined
  }
  return {
    /** Was das Fenster `owner` ins Terminal tippt; ein fremdes Fenster schreibt nichts. */
    write(ref: TerminalRef, data: string, owner: WindowConnection): void {
      const target = resolve(ref)
      if (!target) return
      if (target.kind === 'session')
        dispatchTerminal({ type: 'write', sessionId: target.sessionId, owner: owner.id, data })
      else if (target.kind === 'shell')
        dispatchTerminal({
          type: 'shell-write',
          owner: owner.id,
          shellId: target.shellId,
          data,
          ...viaConnection(target.connection)
        })
      else dispatchTerminal({ type: 'start-write', owner: owner.id, requestId: target.requestId, data })
    },
    /** Die Größe, die das Fenster `owner` meldet; ein fremdes Fenster ändert nichts. */
    resize(ref: TerminalRef, size: TerminalSize, owner: WindowConnection): void {
      const target = resolve(ref)
      if (!target) return
      if (target.kind === 'session')
        dispatchTerminal({ type: 'resize', sessionId: target.sessionId, owner: owner.id, size })
      else if (target.kind === 'shell')
        dispatchTerminal({
          type: 'shell-resize',
          owner: owner.id,
          shellId: target.shellId,
          size,
          ...viaConnection(target.connection)
        })
      else dispatchTerminal({ type: 'start-resize', owner: owner.id, requestId: target.requestId, size })
    },
    /**
     * Das Fenster hat so viele Zeichen der Ausgabe verarbeitet (Flusskontrolle,
     * `output-flow.ts`), für jede Art (terminal/78); ein fremdes Fenster bestätigt nichts.
     */
    ack(ref: TerminalRef, chars: number, owner: WindowConnection): void {
      const target = resolve(ref)
      if (!target) return
      if (target.kind === 'session')
        dispatchTerminal({
          type: 'ack',
          sessionId: target.sessionId,
          owner: owner.id,
          chars,
          ...viaConnection(target.connection)
        })
      else if (target.kind === 'shell')
        dispatchTerminal({
          type: 'shell-ack',
          owner: owner.id,
          shellId: target.shellId,
          chars,
          ...viaConnection(target.connection)
        })
      else dispatchTerminal({ type: 'start-ack', owner: owner.id, requestId: target.requestId, chars })
    },
    /**
     * Das Fenster schließt das Terminal. Bei einer Session baut es die Kachel ab,
     * auf Wunsch zur neuen ID `movedTo` (siehe `terminal.detach`); mit Verbindung
     * nur, wenn es noch ihre ist. Ein Start-Terminal endet ohne Session.
     */
    close(ref: TerminalRef, owner: WindowConnection, movedTo?: SessionId): void {
      const target = 'terminalId' in ref ? targetOf(lifecycle(), ref.terminalId, ref.connection) : ref
      if (!target) return
      if (target.kind === 'shell')
        return void dispatchTerminal({ type: 'shell-close', owner: owner.id, shellId: target.shellId })
      if (target.kind === 'start')
        return void dispatchTerminal({ type: 'start-close', owner: owner.id, requestId: target.requestId })
      const { sessionId, connection } = target
      if (connection !== undefined) {
        dispatch({ type: 'attach-cancel', sessionId, owner: owner.id, connection })
        if (attachedConnection(sessionId) !== connection) return
      }
      dispatchTerminal({ type: 'detach', sessionId, owner: owner.id, ...(movedTo !== undefined && { movedTo }) })
    }
  }
}
