import type { InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import { SHIPPED_AGENT_ADDRESS } from '../../shared/agent-profiles/shipped-agent'
import type { InboxAccessSnapshot } from '../../shared/agent-inbox/access'
import type { Delivery } from '../../shared/agent-inbox/delivery'
import type { InboxClaimRow } from './claim-ledger'
import type { DeliveryRecord } from './delivery-journal'
import type { PendingPublication } from './checkpoint'
import type { InboxScan } from './scan'

type Thread = InboxScan['threads'][number]
type Source = Thread['messages'][number]
export type DispatchSource = {
  publication: PendingPublication
  message: Source
  profile: AgentProfile
  thread: Thread
  manual: boolean
  reviewRequired?: boolean
  resumeOf?: string
  /**
   * Der Empfänger hat die Kennung des mitgelieferten Agenten, und unter seiner Adresse steht im Chat schon eine
   * Antwort auf die Nachricht. Ohne Anspruch ist sie nicht von ihm: Ein neues Profil mit dieser Kennung übernimmt
   * nichts, was der Agent beantwortet hat. Bei jedem anderen Profil ist sie seine eigene und hält keinen Anspruch auf.
   */
  answered?: boolean
}
export type Candidate = DispatchSource & { claim: InboxClaimRow; blocker?: InboxClaimRow | undefined }
type State = Pick<Delivery, 'status' | 'reason' | 'blockedBy'>

function senderPolicy(input: InboxAccessSnapshot, profiles: AgentProfile[], message: Source, target: string) {
  if (message.from === 'human:owner') return 'allowed'
  const sender = profiles.find((profile) => 'agent:' + profile.id === message.from)
  if (sender && !sender.allowedTargets.includes(target)) return 'denied'
  const grants = input.grants.filter((grant) => grant.requested.actor === message.from)
  const granted = grants.some(
    ({ state, requested }) =>
      state === 'approved' && requested.rights.includes('activate') && requested.targets.includes(target)
  )
  if (granted) return 'allowed'
  return grants.length || !sender ? 'denied' : 'manual'
}

function eligiblePublication(
  publication: PendingPublication | undefined,
  message: Source,
  thread: Thread,
  trust: InboxAccessSnapshot['trust']
): publication is PendingPublication {
  if (!publication || publication.fingerprint !== message.fingerprint || publication.origin === 'conflict') return false
  if (publication.origin === 'approval' && trust === 'verified') return false
  return thread.lifecycle === 'open' && message.expectsResponse && thread.participants.includes(message.from)
}

/** Ein Dateiname oder die Angabe human:owner im Markdown ersetzt keine lokale Freigabe. */
export function candidates(snapshot: InboxScan, publications: PendingPublication[], access: InboxAccessSnapshot) {
  const found: DispatchSource[] = []
  const pending = new Map(publications.map((p) => [p.id, p]))
  for (const thread of snapshot.threads) {
    for (const message of thread.messages) {
      const publication = pending.get(message.id)
      if (!eligiblePublication(publication, message, thread, access.trust)) continue
      for (const target of message.to) {
        const choice = recipient(snapshot.profiles, message, target, access)
        if (!choice || !thread.participants.includes(target)) continue
        const answered =
          target === SHIPPED_AGENT_ADDRESS &&
          thread.messages.some(({ from, replyTo }) => from === target && replyTo === message.id)
        found.push({ ...choice, thread, message, publication, answered })
      }
    }
  }
  return found
}

function temporaryMailbox(access: InboxAccessSnapshot, target: string): AgentProfile | undefined {
  const grant = access.grants.find(
    ({ state, requested }) =>
      state === 'approved' &&
      requested.actor === target &&
      requested.provider === 'temporary' &&
      requested.role === 'mailbox' &&
      requested.rights.includes('read') &&
      requested.until !== undefined &&
      requested.until > Date.now()
  )
  if (!grant) return
  const { name, capabilities, targets } = grant.requested
  return {
    id: target.slice(6),
    name,
    description: '',
    schemaVersion: 2,
    provider: 'mailbox',
    model: 'default',
    effort: 'default',
    activation: 'manual',
    capabilityProfile: 'read-only',
    maxConcurrentRuns: 1,
    body: '',
    allowedTargets: targets,
    capabilities
  }
}

function recipient(profiles: AgentProfile[], message: Source, target: string, access: InboxAccessSnapshot) {
  if (message.from === target || !target.startsWith('agent:')) return
  const profile = profiles.find((p) => 'agent:' + p.id === target) ?? temporaryMailbox(access, target)
  if (!profile || (profile.activation === 'disabled' && profile.provider !== 'mailbox')) return
  const permission = senderPolicy(access, profiles, message, target)
  if (permission === 'denied') return
  // Bei einer neuen externen Kette ist die erste Aktivierung eine Entscheidung.
  const externalRoot = message.from !== 'human:owner' && !message.replyTo
  return {
    profile,
    manual:
      permission === 'manual' ||
      externalRoot ||
      profile.activation === 'manual' ||
      profile.capabilityProfile !== 'read-only'
  }
}

// Das gemeinsame Journal quittiert einen beendeten Lauf ohne Ergebnis als
// fehlgeschlagen. Den bestätigten Stopp kennt nur der einleitende Desktop.
function confirmedStop(claim: InboxClaimRow, old?: DeliveryRecord) {
  return (
    claim.state === 'failed' &&
    claim.via === 'automatic' &&
    !!claim.claimId &&
    old?.runId === claim.claimId &&
    old.status === 'canceled' &&
    old.reason === 'canceled'
  )
}

// Endete im gemeinsamen Turn eine andere Kette, ist auch dieser Anspruch beendet. Der Grund bleibt lesbar und zählt
// nicht als Fehler des Auftrags.
function interruptedTogether(claim: InboxClaimRow, old?: DeliveryRecord): State | undefined {
  const interrupted = claim.state === 'failed' && !claim.decision && !!claim.claimId && old?.runId === claim.claimId
  return interrupted && old.reason === 'interrupted' ? { status: 'failed', reason: 'interrupted' } : undefined
}

const settled: Partial<Record<InboxClaimRow['state'], State>> = {
  completed: { status: 'completed' },
  failed: { status: 'failed' },
  uncertain: { status: 'uncertain' },
  reassigned: { status: 'canceled' },
  declined: { status: 'canceled' },
  question: { status: 'blocked' },
  blocked: { status: 'blocked' }
}
function settledState({ state, decision }: InboxClaimRow): State | undefined {
  // Das bestätigte Ende ist schon eine Entscheidung und braucht keine zweite.
  if (state === 'failed' && decision?.action.kind === 'resolve') return { status: 'failed', reason: 'resolved' }
  return settled[state]
}

function projectState(candidate: Candidate, trust: InboxAccessSnapshot['trust'], old?: DeliveryRecord): State {
  const { claim } = candidate
  if (confirmedStop(claim, old)) return { status: 'canceled', reason: 'canceled' }
  return (
    interruptedTogether(claim, old) ??
    settledState(claim) ??
    activeState(claim, old) ??
    queuedState(candidate, trust, old)
  )
}

// Eine Postfachübernahme läuft außerhalb des Desktops. Nur bei einem
// lokalen Start bedeutet der fehlende Prozess einen unklaren Ausgang.
function activeState(claim: InboxClaimRow, old?: DeliveryRecord): State | undefined {
  if (claim.via === 'mailbox') {
    return {
      status: claim.state === 'running' ? 'running' : 'blocked',
      reason: claim.receivedAt === undefined ? 'claimed' : 'received'
    }
  }
  if (claim.state === 'running')
    return old?.status === 'running' ? { status: 'running' } : { status: 'uncertain', reason: 'interrupted' }
  if (claim.state === 'claimed') return { status: 'blocked', reason: 'claimed' }
}

/** Der Auftrag, der denselben Empfänger belegt. Eigene laufende Turns ordnet der Desktop schon selbst nacheinander. */
export function blockerOf(
  claim: InboxClaimRow,
  occupied: readonly InboxClaimRow[],
  deliveries: ReadonlyMap<string, Pick<DeliveryRecord, 'status'>>
) {
  return occupied.find(
    (row) =>
      row.recipient === claim.recipient &&
      row.deliveryId !== claim.deliveryId &&
      deliveries.get(row.deliveryId)?.status !== 'running'
  )
}

function recipientBusy({ profile, blocker }: Candidate): State | undefined {
  // Ein Postfach arbeitet seine Aufträge selbst nacheinander ab. Erst ein unklarer Ausgang hält es auf.
  if (!blocker || (profile.provider === 'mailbox' && blocker.state !== 'uncertain')) return
  const { threadId, messageId } = blocker
  return { status: 'blocked', reason: 'recipient-busy', blockedBy: { threadId, messageId } }
}

function approvalState(
  { publication, manual }: Candidate,
  trust: InboxAccessSnapshot['trust'],
  old?: DeliveryRecord
): State | undefined {
  if (old?.approved) return
  if (publication.origin === 'approval' && trust !== 'trusted')
    return { status: 'awaiting_approval', reason: 'file-approval' }
  if (manual) return { status: 'awaiting_approval', reason: 'manual' }
}

// Diese Gründe leitet jeder Abgleich neu ab. Die übrigen setzt nur die Zustellung selbst.
const derived: readonly State['reason'][] = ['mailbox', 'recipient-busy', 'claimed', 'received', 'unauthorized']
function keptReason(old?: DeliveryRecord): State | undefined {
  if (old?.status !== 'blocked' || !old.reason || derived.includes(old.reason)) return
  return { status: 'blocked', reason: old.reason }
}

function queuedState(candidate: Candidate, trust: InboxAccessSnapshot['trust'], old?: DeliveryRecord): State {
  if (candidate.reviewRequired) return { status: 'blocked', reason: 'unauthorized' }
  const occupied = recipientBusy(candidate)
  if (candidate.profile.provider === 'mailbox') return occupied ?? { status: 'blocked', reason: 'mailbox' }
  return approvalState(candidate, trust, old) ?? occupied ?? keptReason(old) ?? { status: 'queued' }
}

type Projection = {
  inboxId: string
  checkout: InboxSnapshot['checkout']
  verifiedCheckout: string | null
  profileHash: string
  now: number
  uuid: () => string
  trust: InboxAccessSnapshot['trust']
}

function executionHistory(now: number, old?: DeliveryRecord) {
  return {
    attempt: old?.attempt ?? 0,
    uncounted: old?.uncounted,
    task: old?.task,
    starts: old?.starts,
    firstStartedAt: old?.firstStartedAt,
    receivedAt: old ? old.receivedAt : now
  }
}
function sameProjection(candidate: Candidate, current: DeliveryRecord | undefined, state: State) {
  return (
    current?.managed?.revision === candidate.claim.revision &&
    current.status === state.status &&
    current.reason === state.reason &&
    current.blockedBy?.messageId === state.blockedBy?.messageId
  )
}

export function project(candidate: Candidate, context: Projection, old?: DeliveryRecord): DeliveryRecord | undefined {
  const { message, profile, claim, publication, thread } = candidate
  const { checkout, inboxId, profileHash, now, uuid, trust } = context
  if (checkout === undefined || publication.origin === 'conflict') return
  const current =
    old?.managed?.profileHash === profileHash && old.managed.checkout === context.verifiedCheckout ? old : undefined
  const state = projectState(candidate, trust, current)
  if (sameProjection(candidate, current, state)) return
  const before = thread.messages.slice(0, thread.messages.indexOf(message)).slice(-49)
  return {
    id: claim.deliveryId,
    threadId: thread.id,
    messageId: message.id,
    recipient: profile.id,
    managed: {
      inboxId,
      checkout: context.verifiedCheckout,
      revision: claim.revision,
      origin: publication.origin,
      profileHash
    },
    fingerprint: message.fingerprint,
    correlationId: message.correlationId,
    responseId: claim.resultId ?? old?.responseId ?? uuid(),
    approved: current?.approved ?? false,
    limitLifted: current?.limitLifted,
    checkout,
    delegated: message.from.startsWith('agent:'),
    round: message.round === true || thread.mode === 'round',
    history: before.map(({ id, fingerprint }) => ({ id, fingerprint })),
    sessionId: current?.sessionId,
    runId: claim.claimId,
    bundle: claim.bundle,
    ...executionHistory(now, old),
    sender: message.from,
    // Seit wann er in diesem Zustand steht: Ein Commit im Hauptordner ändert nur den Beleg, nicht die Wartezeit.
    updatedAt: old && old.status === state.status && old.reason === state.reason ? old.updatedAt : now,
    ...state
  }
}
