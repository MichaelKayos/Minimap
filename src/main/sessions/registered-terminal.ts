import * as v from 'valibot'
import { absolutePathSchema, type SessionId } from '../../shared/brands'
import type { SessionRecord, SessionEndReason } from '../../shared/sessions/session-record'
import type { SessionStart, SessionChange, TerminalStart } from './session-start'
export function registeredTerminal(
  start: (input: SessionStart) => SessionRecord,
  change: (id: SessionId, patch: SessionChange) => unknown,
  get: (id: SessionId) => SessionRecord | undefined,
  finish: (id: SessionId, reason: SessionEndReason) => unknown
) {
  /** Eine direkte PTY oder Shell, auch bei einem Ende vor der Startbestätigung. */
  return function terminal(entry: TerminalStart) {
    const row = start({
      ...entry,
      place: { environment: entry.environment, cwd: v.parse(absolutePathSchema, entry.cwd) },
      holder: 'core',
      ...(entry.kind === 'terminal' && { own: true })
    })
    change(row.id, {
      holder: 'core',
      backend: { ...row.backend, terminalId: entry.terminalId },
      observers: [entry.owner]
    })
    let ended = false
    return {
      live() {
        if (!ended && get(row.id)?.backend.terminalId === entry.terminalId)
          change(row.id, { lifecycle: 'live', activity: 'running', reason: undefined })
      },
      end(result: 'ended' | 'unknown') {
        ended = true
        if (get(row.id)?.backend.terminalId !== entry.terminalId) return
        if (result === 'ended') finish(row.id, 'exited')
        else change(row.id, { observers: [], lifecycle: 'unclear', activity: 'unknown', reason: 'connection-lost' })
      }
    }
  }
}

/** Ein alter Prozess gehört nur mit identischer Startzeit zum Terminal. */
export function terminalStop(
  row: SessionRecord,
  host: import('../ports/session-file').TurnProcess | undefined,
  proof: ReturnType<typeof import('./session-owners').owner>
) {
  if (row.kind !== 'terminal' || row.holder !== 'core' || !row.own || !row.backend.terminalId || !host?.stopTerminal)
    return
  const stamp = proof?.start?.stamp
  if (!proof || !stamp || proof.pid === host.pid) return
  return (force: boolean) => host.stopTerminal!(proof.pid, stamp, force)
}
