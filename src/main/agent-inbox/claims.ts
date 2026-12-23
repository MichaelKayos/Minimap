import { sameBranch } from './inbox-root'
import { priorDeliveries } from './delivery-journal'
import { randomUUID } from 'node:crypto'
import { withSummary, resumeProof } from './continuation'
import { processLanguage } from '../../shared/i18n/current'
import * as v from 'valibot'
import type { JobCommand, JobDecision } from '../../shared/agent-inbox/jobs'
import type { AbsolutePath } from '../../shared/brands'
import type { InboxRoot } from './inbox-root'
import type { InboxCoordinator } from './coordinator'
import {
  readClaims,
  offerSchema,
  reserveSchema,
  acknowledgmentSchema,
  conflict,
  settlesFailure,
  type InboxClaimRow,
  type Claims,
  type ClaimResult,
  type Acknowledgment,
  type Reservation,
  type Offer
} from './claim-ledger'

type Live = () => Promise<boolean>
type Command = Reservation | Acknowledgment
type Proof = InboxCoordinator['claimProof']
const unauthorized = { reason: 'unauthorized' } as const
const invalid = { reason: 'invalid_input' } as const
const expired = { reason: 'expired' } as const

const occupies = ({ state }: InboxClaimRow) => ['claimed', 'running', 'uncertain'].includes(state)

function reserve(row: InboxClaimRow, command: Reservation, claims: Claims, now: number): ClaimResult {
  if (row.revision !== command.expectedRevision) return conflict
  if (row.resumeOf && command.via !== 'automatic') return unauthorized
  if (command.via === 'mailbox' && !command.holder) return unauthorized
  const expiresAt = Math.min(now + command.leaseMs, command.deadline ?? Number.MAX_SAFE_INTEGER)
  if (expiresAt <= now) return expired
  for (const entry of claims.deliveries.values()) {
    if (entry.row.recipient === row.recipient && occupies(entry.row)) return { reason: 'busy' }
  }
  if (row.state !== 'queued') return conflict
  return {
    value: { ...row, state: 'claimed', revision: row.revision + 1, claimId: randomUUID(), via: command.via, expiresAt }
  }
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

function acknowledge(row: InboxClaimRow, command: Acknowledgment, now: number): ClaimResult {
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

async function recover(row: InboxClaimRow, root: InboxRoot, proof: Proof): Promise<InboxClaimRow> {
  const revision = row.revision + 1
  if (row.state === 'claimed') {
    const { threadId, messageId, recipient, fingerprint, deliveryId, receivedAt, resumeOf } = row
    return { threadId, messageId, recipient, fingerprint, deliveryId, receivedAt, resumeOf, revision, state: 'queued' }
  }
  const resultId = await proof.result(root, row)
  return { ...row, revision, state: resultId ? 'completed' : 'uncertain', resultId }
}

async function reconcile(claims: Claims, root: InboxRoot, proof: Proof, now: number) {
  for (const { row, checkout, holder } of claims.deliveries.values()) {
    if (!row.expiresAt || row.expiresAt > now) continue
    if (row.state !== 'claimed' && row.state !== 'running') continue
    const current = sameBranch(checkout, root.checkout)
    const next =
      current || row.state === 'claimed'
        ? await recover(row, root, proof)
        : { ...row, revision: row.revision + 1, state: 'uncertain' as const }
    const result = await claims.append(await withSummary(claims, root, proof, next), next.claimId ? holder : undefined)
    if ('reason' in result) return result
  }
}

function replay(claims: Claims, row: InboxClaimRow, key: string, content: string): ClaimResult | undefined {
  const previous = claims.receipts.get(key)
  if (!previous) return
  if (previous.operation?.content !== content) return conflict
  if (previous.row.claimId !== row.claimId || row.decision) return expired
  if (row.state === 'uncertain') return { reason: 'uncertain' }
  return { value: row }
}

function decidable({ state }: InboxClaimRow, kind: JobCommand['action']['kind']) {
  if (kind === 'resolve') return state === 'uncertain'
  if (state === 'failed') return settlesFailure(kind)
  return ['queued', 'declined', 'blocked', 'question'].includes(state)
}

async function decideOnce(claims: Claims, row: InboxClaimRow, command: JobCommand, at: number): Promise<ClaimResult> {
  const { revision, action } = command
  if (row.decision?.revision === revision) {
    return JSON.stringify(row.decision.action) === JSON.stringify(action) ? { value: row } : conflict
  }
  if (row.revision !== revision) return conflict
  const resolving = action.kind === 'resolve'
  if (!decidable(row, action.kind)) return conflict
  if (row.decision && row.decision.action.kind !== 'resolve' && !row.decision.notificationId) return conflict
  const decision = { id: randomUUID(), revision, action, language: processLanguage(), at }
  return claims.append({ ...row, state: resolving ? 'failed' : 'blocked', revision: revision + 1, decision })
}

async function consistentDesktop(coordinator: InboxCoordinator, root: InboxRoot, claims: Claims) {
  const journal = await coordinator.inspectJournal?.('delivery', root.root)
  if (!journal) return true
  if ('reason' in journal) return false
  const prior = priorDeliveries(journal.value)
  if (!prior) return false
  for (const row of prior) {
    const claim = claims.deliveries.get(row.id)?.row
    if (
      !claim ||
      claim.messageId !== row.messageId ||
      claim.recipient !== 'agent:' + row.recipient ||
      claim.fingerprint !== row.fingerprint
    )
      return false
    if (claim.revision < (row.managed?.revision ?? 0) || (row.attempt > 0 && claim.state === 'queued')) return false
  }
  return true
}

export function createInboxClaims(coordinator: InboxCoordinator, now: () => number = Date.now) {
  const open = coordinator.journal('claims')
  const proof = coordinator.claimProof

  async function run<T>(
    context: AbsolutePath,
    work: (root: InboxRoot, claims: Claims) => Promise<ClaimResult<T>>
  ): Promise<ClaimResult<T>> {
    return coordinator.run(context, async (root): Promise<ClaimResult<T>> => {
      const journal = await open(root.root)
      if ('reason' in journal) return journal
      try {
        const claims = readClaims(journal, root)
        if ('reason' in claims) return claims
        if (!(await consistentDesktop(coordinator, root, claims))) return { reason: 'damaged' }
        const refusal = await reconcile(claims, root, proof, now())
        if (refusal) return refusal
        return await work(root, claims)
      } finally {
        await journal.close()
      }
    })
  }

  // Entscheidung und Anspruch konkurrieren um dieselbe Revision. Zuerst wird
  // die alte Zustellung gesperrt. Danach kann die Veröffentlichung fortgesetzt werden.
  function decide(context: AbsolutePath, command: JobCommand, live: Live, receipt?: JobDecision) {
    return run<InboxClaimRow>(context, async (root, claims) => {
      const event = claims.deliveries.get(command.deliveryId)
      if (!event || !sameBranch(event.checkout, root.checkout)) return { reason: 'missing' }
      const row = event.row
      if (row.state === 'uncertain' && command.action.kind !== 'resolve') return { reason: 'uncertain' }
      if (row.state === 'claimed' || row.state === 'running') return { reason: 'busy' }
      if (!(await live()) || !(await proof.source(root, row))) return unauthorized
      if (receipt) {
        if (row.decision?.id !== receipt.id) return conflict
        if (row.decision.notificationId) return { value: row }
        const outcomes = {
          resolve: 'failed',
          complete: 'completed',
          decline: 'declined',
          block: 'blocked',
          ask: 'question',
          reassign: 'reassigned'
        } as const
        return claims.append({
          ...row,
          revision: row.revision + 1,
          decision: receipt,
          state: outcomes[receipt.action.kind]
        })
      }
      return decideOnce(claims, row, command, now())
    })
  }

  function offer(context: AbsolutePath, item: Offer, resumeOf?: string) {
    return run<InboxClaimRow>(context, async (root, claims) => {
      const parsed = v.safeParse(offerSchema, item)
      if (!parsed.success) return invalid
      if (resumeOf) {
        if (!(await resumeProof(root, claims, proof, parsed.output, resumeOf))) return conflict
      } else if (!(await proof.source(root, parsed.output))) return conflict
      return claims.offer(parsed.output, resumeOf)
    })
  }

  function list(context: AbsolutePath, actor?: string) {
    return run<InboxClaimRow[]>(context, async (root, claims) => ({
      value: [...claims.deliveries.values()]
        .filter((entry) => sameBranch(entry.checkout, root.checkout) && (!actor || entry.row.recipient === actor))
        .map((entry) => entry.row)
    }))
  }

  async function checkSource(
    root: InboxRoot,
    context: AbsolutePath,
    row: InboxClaimRow,
    request: Command,
    holderMatches: boolean
  ) {
    if ('phase' in request) {
      if (!holderMatches) return unauthorized
      if (request.resultId && request.resultId !== (await proof.result(root, row))) return conflict
      if (request.phase === 'completed' && !request.resultId && (await proof.order(root, row))) return conflict
    }
    if (!(await proof.source(root, row))) return conflict
    const current = await coordinator.resolve(context)
    if ('reason' in current || current.value.id !== root.id || current.value.checkout !== root.checkout) return conflict
  }

  function command(context: AbsolutePath, request: Command, live: Live) {
    return run<InboxClaimRow>(context, async (root, claims) => {
      const entry = claims.deliveries.get(request.deliveryId)
      if (!entry || !sameBranch(entry.checkout, root.checkout)) return { reason: 'missing' }
      const { row } = entry
      if (row.recipient !== request.actor || !(await live())) return unauthorized
      const holder = proof.hash(JSON.stringify([request.actor, request.holder ?? null]))
      const key = proof.hash(JSON.stringify([request.actor, request.idempotencyKey]))
      const content = proof.hash(JSON.stringify(request))
      const prior = replay(claims, row, key, content)
      if (prior) return prior
      const refused = await checkSource(root, context, row, request, entry.holder === holder)
      if (refused) return refused
      if (!(await live())) return unauthorized
      const result = 'phase' in request ? acknowledge(row, request, now()) : reserve(row, request, claims, now())
      if ('reason' in result) return result
      return claims.append(await withSummary(claims, root, proof, result.value), holder, { key, content })
    })
  }

  // Nur lesen, da die Veröffentlichung bereits in der Warteschlange des Koordinators laufen kann.
  async function owns(root: InboxRoot, actor: string, holder: string | undefined, claimId: string, messageId: string) {
    const journal = await open(root.root)
    if ('reason' in journal) return false
    try {
      const claims = readClaims(journal, root)
      if ('reason' in claims) return false
      const binding = proof.hash(JSON.stringify([actor, holder]))
      return [...claims.deliveries.values()].some(
        (entry) =>
          sameBranch(entry.checkout, root.checkout) &&
          entry.holder === binding &&
          entry.row.claimId === claimId &&
          entry.row.messageId === messageId &&
          entry.row.state === 'running' &&
          entry.row.recipient === actor &&
          (entry.row.expiresAt ?? 0) > now()
      )
    } finally {
      await journal.close()
    }
  }
  /** Belegte Empfänger über alle Checkouts, weil auch der Anspruch keinen Checkout unterscheidet. */
  function occupied(context: AbsolutePath) {
    return run<InboxClaimRow[]>(context, async (_, claims) => ({
      value: [...claims.deliveries.values()].map((entry) => entry.row).filter(occupies)
    }))
  }
  return {
    list,
    occupied,
    decide,
    offer,
    owns,
    async reserve(context: AbsolutePath, request: Reservation, live: Live): Promise<ClaimResult> {
      const parsed = v.safeParse(reserveSchema, request)
      return parsed.success ? command(context, parsed.output, live) : invalid
    },
    async acknowledge(context: AbsolutePath, request: Acknowledgment, live: Live): Promise<ClaimResult> {
      const parsed = v.safeParse(acknowledgmentSchema, request)
      return parsed.success ? command(context, parsed.output, live) : invalid
    }
  }
}
export type InboxClaims = ReturnType<typeof createInboxClaims>
