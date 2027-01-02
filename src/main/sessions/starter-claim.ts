import type { AbsolutePath } from '../../shared/brands'
import type { SessionRecord } from '../../shared/sessions/session-record'
import type { SessionStart } from './session-start'
export function pendingStart(row: SessionRecord) {
  return row.lifecycle === 'starting' || row.lifecycle === 'unreconciled' || row.lifecycle === 'unclear'
}

export function pendingTickets(records: readonly SessionRecord[], root: AbsolutePath) {
  return records.flatMap((row) => {
    if (row.place.environment !== root || row.origin.starter !== 'autopilot') return []
    const ticket = row.origin.starterRef
    return ticket && pendingStart(row) ? [{ ticket, id: row.backend.handles.at(-1) ?? row.id }] : []
  })
}

function sameDraft(saved: SessionRecord['origin'], input: SessionRecord['origin']) {
  return (
    !!input.composer &&
    !!input.composerRevision &&
    saved.composer === input.composer &&
    saved.composerRevision === input.composerRevision
  )
}

/** Dieselbe Belegung beim Planen und bei der endgültigen Übergabe unter der Profilsperre. */
export function occupiesStart(row: SessionRecord, input: Pick<SessionStart, 'origin' | 'place'> | undefined) {
  if (!input?.origin || row.place.environment !== input.place.environment) return false
  if (input.origin.firstTurn && input.origin.request && input.origin.request === row.origin.request) return true
  if (sameDraft(row.origin, input.origin)) return true
  if (!input.origin.starter) return false
  if (!pendingStart(row) && !(row.origin.starter === 'autopilot' && row.lifecycle === 'live')) return false
  return (
    (row.origin.starter === input.origin.starter && row.origin.starterRef === input.origin.starterRef) ||
    (row.origin.starter === 'autopilot' &&
      row.place.cwd !== input.place.environment &&
      row.place.cwd === input.place.cwd)
  )
}
