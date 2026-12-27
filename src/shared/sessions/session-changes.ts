/**
 * Was sich zwischen zwei Abfragen von `claude agents` an den Sessions geändert
 * hat, als Ereignisse des Katalogs (erweiterungen/14): ein anderer Status einer
 * laufenden Session, oder sie ist nicht mehr gelistet. Ohne beide Stände
 * (erste Abfrage, Pause, zu viele Fehler) ist nichts bekannt und nichts geändert.
 */
import type { SessionId } from '../brands'
import type { SessionStatus } from '../session'
import { LIVE_STATUSES } from '../contract/events/session'

type LiveStatus = (typeof LIVE_STATUSES)[number]

export type SessionChange =
  | { readonly kind: 'status'; readonly sessionId: SessionId; readonly status: LiveStatus }
  | { readonly kind: 'ended'; readonly sessionId: SessionId }

type Listed = ReadonlyMap<SessionId, { readonly status?: SessionStatus | undefined }>

const isLive = (status: SessionStatus | undefined): status is LiveStatus =>
  (LIVE_STATUSES as readonly (SessionStatus | undefined)[]).includes(status)

export function sessionChanges(before: Listed | undefined, after: Listed | undefined): SessionChange[] {
  if (!before || !after) return []
  const changes: SessionChange[] = []
  for (const [sessionId, { status }] of after) {
    if (isLive(status) && before.get(sessionId)?.status !== status) changes.push({ kind: 'status', sessionId, status })
  }
  for (const sessionId of before.keys()) if (!after.has(sessionId)) changes.push({ kind: 'ended', sessionId })
  return changes
}
