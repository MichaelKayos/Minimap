import { pendingStart, occupiesStart } from './starter-claim'
import type { StarterAccess } from '../ports/starter-access'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { SessionRegister } from './session-register'
import type { SessionStart } from './session-start'
import type { SessionRecord } from '../../shared/sessions/session-record'

interface Parts extends Pick<SessionRegister, 'get' | 'snapshot'> {
  markUnclear(id: SessionId): void
  markWritten(row: SessionRecord): void
  starterCurrent(row: SessionRecord): boolean
  access: StarterAccess | undefined
  settle(id: SessionId): unknown
  commit(): { ok: true } | { reason: string }
}

export function starterCommands({
  get,
  snapshot,
  markUnclear,
  markWritten,
  access,
  settle,
  commit,
  starterCurrent
}: Parts) {
  // Die Profilzeilen sind synchron wiederhergestellt. Vor der ersten Übergabe je Projekt
  // die alten Belege klären. Ungewisse Starts bleiben am jeweiligen Auftrag hängen.
  const ready = new Set<AbsolutePath>()
  function reconcile(root: AbsolutePath) {
    if (ready.has(root)) return true
    for (const row of snapshot().records) {
      if (row.place.environment !== root || !row.own || !pendingStart(row)) continue
      const state = settle(row.id)
      if (state === 'storage') return false
      // Bis zur ersten Anbieterliste bleibt der Hintergrundstart reserviert und noch abgleichbar.
      if (row.lifecycle === 'unreconciled' && row.kind === 'terminal' && row.holder === 'external') continue
      if (row.lifecycle === 'unreconciled' && (state === 'unclear' || state === 'running')) {
        markUnclear(row.id)
      }
    }
    if ('reason' in commit()) return false
    ready.add(root)
    return true
  }
  function mayStart({ origin, place }: SessionStart) {
    const { environment } = place
    if (!origin?.starter || !origin.starterRef || !reconcile(environment)) return false
    if (access?.(origin.starter, 'sessions.start', environment) !== 'allowed') return false
    return !snapshot().records.some((row) => occupiesStart(row, { origin, place }))
  }
  function permits(
    starter: Parameters<StarterAccess>[0],
    operation: 'sessions.start' | 'sessions.end' | 'sessions.send',
    id: SessionId,
    environment?: AbsolutePath,
    confirmed = false
  ) {
    const before = get(id)
    if (!before || !reconcile(before.place.environment)) return false
    const row = get(id)
    return (
      !!row &&
      !pendingStart(row) &&
      (operation === 'sessions.send' || starterCurrent(row)) &&
      access?.(starter, operation, environment ?? row.place.environment, row, confirmed) === 'allowed'
    )
  }
  function userWritten(id: SessionId) {
    const row = get(id)
    if (!row?.origin.starter || row.origin.userWritten) return
    markWritten(row)
    commit()
  }

  return { mayStart, permits, userWritten }
}
