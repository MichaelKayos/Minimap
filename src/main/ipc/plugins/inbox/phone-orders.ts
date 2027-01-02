/**
 * Was in einer Unterhaltung noch zu tun ist, wie das Handy es zeigt (remote-control/80, 504): die Zustellungen an Agenten
 * des Projekts, die Nachrichten an den mitgelieferten Agenten und jede Nachricht des Nutzers, zu der es noch keines von
 * beiden gibt. Nach dem Senden steht darum immer ein Stand da, auch wenn nichts begann.
 */
import type { Delivery, DeliveryReason, DeliverySnapshot } from '../../../../shared/agent-inbox/delivery'
import { isProviderStop } from '../../../../shared/agent-inbox/delivery'
import { deliveryActions, needsDecision } from '../../../../shared/agent-inbox/delivery-actions'
import type { InboxMessage, InboxSnapshot } from '../../../../shared/agent-inbox/model'
import { INBOX_OWNER } from '../../../../shared/agent-inbox/questions'
import { SHIPPED_AGENT_ADDRESS, SHIPPED_AGENT_ID } from '../../../../shared/agent-profiles/shipped-agent'
import type { AgentHalt, AgentOverview, AgentWork } from '../../../../shared/contract/minimap-agents'
import type { InboxOrder, InboxWhy } from '../../../../shared/inbox-view'

type Thread = InboxSnapshot['threads'][number]
type State = Pick<
  DeliverySnapshot,
  'deliveries' | 'settings' | 'pausedThreads' | 'pausedAgents' | 'chains' | 'journalAvailable' | 'unheard'
>

/** Der Stand der Inbox eines Ordners, aus dem die Aufträge entstehen. */
export interface OrderSources {
  delivery: State
  /** Das Journal ist gerade nur gesperrt (`busy`) oder bis zum Neustart ausgefallen (`failed`). */
  journal: 'busy' | 'failed' | undefined
  /** Der mitgelieferte Agent, wenn er in diesem Ordner antwortet. */
  shipped: Pick<AgentOverview, 'halted' | 'status' | 'work'> | undefined
  inbox: Pick<InboxSnapshot, 'checkout' | 'threads' | 'profiles'>
  nameOf: (address: string) => string
  now: number
}

/** So lange darf eine Nachricht ohne Auftrag sein, bis das Handy es nennt. */
const PICKED_UP_MS = 60_000

const reasons: Partial<Record<DeliveryReason, InboxWhy>> = {
  'hour-limit': 'limit',
  'agent-limit': 'limit',
  'queue-limit': 'limit',
  'active-limit': 'limit',
  'activation-limit': 'limit',
  'delegation-limit': 'limit',
  'chain-timeout': 'timeout',
  timeout: 'timeout',
  unauthorized: 'rights',
  'permission-contact-unavailable': 'rights',
  'recipient-busy': 'busy',
  'session-busy': 'busy',
  mailbox: 'mailbox',
  interrupted: 'interrupted',
  'model-missing': 'model',
  'model-without-tools': 'model',
  'journal-unavailable': 'journal'
}
const whyOfReason = (reason: DeliveryReason | undefined): InboxWhy | undefined =>
  reason && (reasons[reason] ?? (isProviderStop(reason) ? 'account' : undefined))

/** Was der Nutzer anhielt; es gilt auch für einen Auftrag, der noch auf seinen Start wartet. */
function pauseOf(row: Delivery, { settings, pausedThreads, pausedAgents, chains }: State): InboxWhy | undefined {
  if (settings.paused) return 'paused'
  const chain = chains?.find(({ correlationId }) => correlationId === row.correlationId)
  const held = pausedThreads.includes(row.threadId) || !!pausedAgents?.includes(row.recipient) || !!chain?.paused
  return held ? 'agent-paused' : undefined
}

function whyOf(row: Delivery, state: State): InboxWhy | undefined {
  if (row.status === 'running') return undefined
  if (!state.journalAvailable) return 'journal'
  if (row.status !== 'queued' && row.status !== 'awaiting_approval') return whyOfReason(row.reason)
  const paused = pauseOf(row, state)
  if (paused || row.status !== 'queued') return paused
  const running = state.deliveries.filter(({ status }) => status === 'running')
  const taken = running.some(({ threadId, recipient }) => threadId === row.threadId || recipient === row.recipient)
  return taken || running.length >= state.settings.concurrent ? 'busy' : undefined
}

/**
 * Die Zustellung lief nicht an, und der Nutzer hat sie nicht verworfen. Neu zu senden rät das Handy nur, wenn sicher
 * nichts mehr folgt: Einen koordinierten Auftrag nimmt der nächste Abgleich wieder auf, sobald seine Quelle stimmt.
 */
function droppedAs({ status, reason, coordinated }: Delivery): Pick<InboxOrder, 'state' | 'why'> | undefined {
  if (status !== 'canceled') return undefined
  if (reason === 'unauthorized') return { state: 'blocked', why: 'rights' }
  if (reason !== 'source-changed') return undefined
  return coordinated ? { state: 'queued', why: 'pending' } : { state: 'blocked', why: 'unstarted' }
}

function deliveryOrder(row: Delivery, latest: string | undefined, { delivery, nameOf }: OrderSources): InboxOrder[] {
  const { id, recipient, status } = row
  const agent = nameOf(`agent:${recipient}`)
  if (status === 'completed') return []
  if (status === 'canceled') {
    const dropped = row.messageId === latest ? droppedAs(row) : undefined
    return dropped ? [{ id, agent, actions: [], ...dropped }] : []
  }
  // Ein bestätigtes Ende ist schon eine Entscheidung; eine verlangte Freigabe steht als offene Frage da.
  if (row.reason === 'resolved' || row.reason === 'permission-required') return []
  const why = whyOf(row, delivery)
  const actions = [...deliveryActions(row)]
  // Wer hier starten oder wiederholen kann, muss dafür nicht an den Rechner.
  const here = actions.includes('run') || actions.includes('retry')
  return [
    {
      id,
      agent,
      state: status === 'awaiting_approval' ? 'approval' : status,
      actions,
      ...(why && { why }),
      ...(needsDecision(row) && !here && { elsewhere: true as const })
    }
  ]
}

const halts: Record<AgentHalt, Pick<InboxOrder, 'state' | 'why'>> = {
  'window-closed': { state: 'queued', why: 'folder-closed' },
  'awaiting-start': { state: 'approval' },
  'inbox-paused': { state: 'queued', why: 'paused' },
  'agent-paused': { state: 'queued', why: 'agent-paused' },
  'chat-paused': { state: 'queued', why: 'agent-paused' },
  'delivery-waiting': { state: 'queued', why: 'locked' },
  'delivery-journal-unavailable': { state: 'blocked', why: 'journal' }
}

/** Wartet diese Nachricht an den mitgelieferten Agenten auf den Start des Nutzers? */
export const awaitsStart = ({ state, halted }: AgentWork): boolean => state === 'queued' && halted === 'awaiting-start'

function workOrder(work: AgentWork, latest: string | undefined, agent: string): InboxOrder[] {
  const { message: id, state, fault, halted, stoppable } = work
  // Ein altes Scheitern ist erledigt, sobald es im Chat weiterging.
  if (state === 'canceled' || (state === 'failed' && id !== latest)) return []
  if (state === 'running') return [{ id, agent, state, actions: ['stop'] }]
  if (state === 'failed') {
    const why = fault === 'folder-missing' ? 'unstarted' : whyOfReason(fault as DeliveryReason | undefined)
    return [{ id, agent, state, actions: [], ...(why && { why }) }]
  }
  // Verwerfen geht auch, wo ein Start nicht wirkt, etwa bei geschlossenem Ordner: Sonst hielte es Neueres auf.
  const actions = [...(awaitsStart(work) ? (['run'] as const) : []), ...(stoppable ? (['cancel'] as const) : [])]
  return [{ id, agent, actions, ...(halted ? halts[halted] : { state: 'queued' as const }) }]
}

/** Die letzte Nachricht des Nutzers, wenn seither niemand schrieb. */
function latestOwn({ lifecycle, messages }: Thread) {
  const last = messages.at(-1)
  return lifecycle === 'open' && last?.from === INBOX_OWNER ? last : undefined
}

/**
 * Eine liegen gebliebene Nachricht wartet auf den Start des Nutzers. Ein Tipp startet sie bei allen, die sie noch nicht
 * haben; darum ist es ein Auftrag mit allen Namen.
 */
function unheardOrder({ id, threadId }: InboxMessage, { delivery, nameOf }: OrderSources): InboxOrder[] {
  const { unheard, pausedThreads, pausedAgents, settings } = delivery
  const recipients = unheard?.find(({ messageId }) => messageId === id)?.recipients
  if (!recipients || settings.paused) return []
  const agent = recipients.map((recipient) => nameOf(`agent:${recipient}`)).join(', ')
  const held = pausedThreads.includes(threadId) || recipients.every((recipient) => pausedAgents?.includes(recipient))
  return [
    { id, agent, ...(held ? { ...halts['agent-paused'], actions: [] } : { state: 'approval', actions: ['run'] }) }
  ]
}

type Stand = Pick<InboxOrder, 'state' | 'why'>

/**
 * Der Stand einer Nachricht, zu der es keinen Auftrag gibt: Er kann noch folgen, darum kein Rat, neu zu senden.
 */
function unmatched(address: string, own: Pick<InboxMessage, 'id' | 'createdAt'>, sources: OrderSources): Stand {
  const { journal, shipped, inbox, delivery, now } = sources
  if (journal === 'failed') return halts['delivery-journal-unavailable']
  if (journal === 'busy') return halts['delivery-waiting']
  if (address === SHIPPED_AGENT_ADDRESS && shipped?.halted) return halts[shipped.halted]
  if (address === SHIPPED_AGENT_ADDRESS && shipped?.status === 'journal-unavailable')
    return halts['delivery-journal-unavailable']
  if (inbox.profiles.some(({ id, provider }) => `agent:${id}` === address && provider === 'mailbox'))
    return { state: 'queued', why: 'mailbox' }
  if (delivery.settings.paused) return halts['inbox-paused']
  const fresh = now - Date.parse(own.createdAt) < PICKED_UP_MS
  return fresh ? { state: 'queued' } : { state: 'queued', why: 'pending' }
}

/** Die offenen Aufträge einer Unterhaltung in der Folge, in der sie entstanden. */
export function ordersOf(thread: Thread, sources: OrderSources): InboxOrder[] {
  const { delivery, shipped, nameOf } = sources
  const own = latestOwn(thread)
  const rows = delivery.deliveries.filter(({ threadId }) => threadId === thread.id)
  const work = (shipped?.work ?? []).filter(({ chat }) => chat === thread.id)
  const isKnown = (address: string) =>
    rows.some(({ messageId, recipient }) => messageId === own?.id && `agent:${recipient}` === address) ||
    (address === SHIPPED_AGENT_ADDRESS && work.some(({ message }) => message === own?.id))
  const waiting = own ? unheardOrder(own, sources) : []
  const rests = new Set(
    waiting.length ? delivery.unheard?.find(({ messageId }) => messageId === own?.id)?.recipients : []
  )
  const missing = (own?.to ?? []).filter(
    (address) =>
      !rests.has(address.slice('agent:'.length)) &&
      address.startsWith('agent:') &&
      (own?.expectsResponse || address === SHIPPED_AGENT_ADDRESS) &&
      !isKnown(address)
  )
  return [
    ...rows.flatMap((row) => deliveryOrder(row, own?.id, sources)),
    ...work.flatMap((one) => workOrder(one, own?.id, nameOf(SHIPPED_AGENT_ADDRESS))),
    ...waiting,
    ...missing.map((address) => ({
      id: own!.id,
      agent: nameOf(address),
      actions: [],
      ...unmatched(address, own!, sources)
    }))
  ]
}

/** Antwortet hier der mitgelieferte Agent? Ein Profil des Projekts mit seiner Kennung geht vor. */
export const shippedIn = (agents: readonly AgentOverview[], profiles: InboxSnapshot['profiles']) =>
  profiles.some(({ id }) => id === SHIPPED_AGENT_ID) ? undefined : agents.find(({ id }) => id === SHIPPED_AGENT_ID)
