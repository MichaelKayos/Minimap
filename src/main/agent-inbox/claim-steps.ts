/**
 * Die Schritte eines Anspruchs, ohne Dateien und Rechte: belegen, weiterführen und freigeben, jeweils für die Zustellung
 * und alle, die in ihrem Bündel mitlaufen (agent-inbox/55). Wer einen Schritt darf, prüft `claims.ts`.
 */
import { randomUUID } from 'node:crypto'
import { sameBranch } from './inbox-root'
import {
  conflict,
  followers,
  type Acknowledgment,
  type Claims,
  type ClaimResult,
  type InboxClaimRow,
  type Reservation
} from './claim-ledger'

/** Der neue Stand der führenden Zustellung und der mitlaufenden, für eine Zeile des Protokolls. */
interface Step {
  next: InboxClaimRow
  members: InboxClaimRow[]
}

const unauthorized = { reason: 'unauthorized' } as const
export const invalid = { reason: 'invalid_input' } as const
export const expired = { reason: 'expired' } as const

/** Ob die Zustellung ihren Empfänger belegt; auch ein ungeklärter Lauf könnte noch schreiben. */
export const occupies = ({ state }: InboxClaimRow) => ['claimed', 'running', 'uncertain'].includes(state)

/**
 * Die Zustellungen, die unter dem neuen Anspruch mitlaufen sollen; passt eine nicht, gibt es keinen. Über ein laufendes
 * Bündel entscheidet nur seine führende Zustellung.
 */
export function joining(
  row: InboxClaimRow,
  request: Reservation | Acknowledgment,
  claims: Claims
): InboxClaimRow[] | undefined {
  if ('phase' in request) return row.bundle ? undefined : []
  const { members = [] } = request
  const rows = members.flatMap(({ deliveryId, expectedRevision }) => {
    const entry = claims.deliveries.get(deliveryId)
    const joins =
      entry?.row.revision === expectedRevision &&
      sameBranch(entry.checkout, claims.deliveries.get(row.deliveryId)?.checkout ?? null) &&
      entry.row.state === 'queued' &&
      entry.row.threadId === row.threadId &&
      entry.row.recipient === row.recipient &&
      !entry.row.resumeOf
    return joins ? [entry.row] : []
  })
  return rows.length === members.length ? rows : undefined
}

/** Belegt den Empfänger für `row` und alle, die mitlaufen. */
export function reserve(
  row: InboxClaimRow,
  joined: readonly InboxClaimRow[],
  command: Reservation,
  claims: Claims,
  now: number
): ClaimResult<Step> {
  if (row.revision !== command.expectedRevision) return conflict
  if (row.resumeOf && command.via !== 'automatic') return unauthorized
  if (command.via === 'mailbox' && !command.holder) return unauthorized
  if (command.members?.length && (command.via !== 'automatic' || row.resumeOf)) return invalid
  const expiresAt = Math.min(now + command.leaseMs, command.deadline ?? Number.MAX_SAFE_INTEGER)
  if (expiresAt <= now) return expired
  for (const entry of claims.deliveries.values()) {
    if (entry.row.recipient === row.recipient && occupies(entry.row)) return { reason: 'busy' }
  }
  if (row.state !== 'queued') return conflict
  const claim = { state: 'claimed' as const, claimId: randomUUID(), via: command.via, expiresAt }
  const members = joined.map((member) => ({
    ...member,
    ...claim,
    bundle: row.deliveryId,
    revision: member.revision + 1
  }))
  return { value: { next: { ...row, ...claim, revision: row.revision + 1 }, members } }
}

// Nur ein externer Teilnehmer verlängert seine Frist. Einen eigenen Turn begrenzt die Kette.
function extendedLease({ via, expiresAt = 0 }: InboxClaimRow, { leaseMs }: Acknowledgment, now: number) {
  return via === 'mailbox' && leaseMs ? Math.max(expiresAt, now + leaseMs) : expiresAt
}

function continueWork(next: InboxClaimRow, command: Acknowledgment, now: number): ClaimResult {
  const { phase, resultId } = command
  if (phase === 'working') return { value: { ...next, expiresAt: extendedLease(next, command, now) } }
  return phase === 'completed' || phase === 'failed' ? { value: { ...next, state: phase, resultId } } : conflict
}

function advance(row: InboxClaimRow, command: Acknowledgment, now: number): ClaimResult {
  if (!row.expiresAt || row.expiresAt <= now) return expired
  if (row.claimId !== command.claimId) return conflict
  const next = { ...row, revision: row.revision + 1 }
  if (command.resultId && command.phase !== 'completed') return invalid
  if (command.phase === 'received' && ['claimed', 'running'].includes(row.state))
    return { value: { ...next, receivedAt: row.receivedAt ?? now } }
  if (command.phase === 'started' && row.state === 'claimed')
    return { value: { ...next, state: 'running', startedAt: now, expiresAt: extendedLease(row, command, now) } }
  return row.state === 'running' ? continueWork(next, command, now) : conflict
}

/** Führt einen Anspruch weiter; was mitläuft, folgt. */
export function acknowledge(
  row: InboxClaimRow,
  command: Acknowledgment,
  claims: Claims,
  now: number
): ClaimResult<Step> {
  const result = advance(row, command, now)
  if ('reason' in result) return result
  return { value: { next: result.value, members: together(claims, row, result.value) } }
}

/** Ein nie begonnener Anspruch gibt seine Zustellung wieder frei. */
export function released(row: InboxClaimRow): InboxClaimRow {
  const { threadId, messageId, recipient, fingerprint, deliveryId, receivedAt, resumeOf } = row
  const revision = row.revision + 1
  return { threadId, messageId, recipient, fingerprint, deliveryId, receivedAt, resumeOf, revision, state: 'queued' }
}

/** Dieselbe Änderung für die mitlaufenden Zustellungen: ein Lauf, ein Ausgang, je Zustellung eine eigene Zeile. */
export function together(claims: Claims, before: InboxClaimRow, next: InboxClaimRow): InboxClaimRow[] {
  const { state, expiresAt, receivedAt, startedAt, resultId } = next
  return followers(claims, before).map((row) =>
    state === 'queued'
      ? released(row)
      : { ...row, revision: row.revision + 1, state, expiresAt, receivedAt, startedAt, resultId }
  )
}
