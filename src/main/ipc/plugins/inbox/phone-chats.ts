/**
 * Die Unterhaltungen der Inbox als Fähigkeit `inbox-chats` (remote-control/80). Geschrieben wird auf denselben Wegen wie
 * am Rechner: Fragen beantwortet `answerInboxQuestion`, Nachrichten veröffentlicht `postFromInbox`.
 */
import type { ChatWriteResult } from '../../../../shared/agent-inbox/chat-writes'
import type { Delivery } from '../../../../shared/agent-inbox/delivery'
import { deliveryActions, isOpenDelivery } from '../../../../shared/agent-inbox/delivery-actions'
import type { InboxMessage, InboxSnapshot } from '../../../../shared/agent-inbox/model'
import { INBOX_OWNER, inboxAttention, openQuestions } from '../../../../shared/agent-inbox/questions'
import type { InboxAttentionItem } from '../../../../shared/agent-inbox/questions'
import type { AbsolutePath } from '../../../../shared/brands'
import { SHIPPED_AGENT_ID } from '../../../../shared/agent-profiles/shipped-agent'
import type { AgentWork } from '../../../../shared/contract/minimap-agents'
import type { ImplOf } from '../../../../shared/capabilities'
import { isAccountHold } from '../../../../shared/cli-calls/types'
import type {
  InboxAsk,
  InboxContact,
  InboxGlance,
  InboxMessageView,
  InboxMove,
  InboxRefusal
} from '../../../../shared/inbox-view'
import { shortened, startOf } from '../../../../shared/util/cut-text'
import {
  answerInboxQuestion,
  startUnheard,
  postFromInbox,
  type AutopilotQuestions,
  type InboxDelivery,
  type InboxThreadWriter
} from '../../../agent-inbox'
import type { InboxProfile } from '../../../ports/inbox-profile'
import type { MinimapAgents } from '../../../ports/minimap-agents'
import { awaitsStart, ordersOf, shippedIn } from './phone-orders'
import { contactsOf, openInbox, restingOf, unavailable, type InboxSources } from './phone-root'

type Chats = ImplOf<'inbox-chats', 'main'>
type Thread = InboxSnapshot['threads'][number]
interface ChatParts extends InboxSources {
  writer: Pick<InboxThreadWriter, 'create' | 'send' | 'publishMessage' | 'change'>
  delivery: Pick<
    InboxDelivery,
    'read' | 'control' | 'send' | 'begin' | 'emergency' | 'configure' | 'catchUp' | 'waits' | 'journalFailed'
  >
  /** Der mitgelieferte Agent; er hat keine Zustellungen, nur einen Stand je Nachricht. */
  agents?: Pick<MinimapAgents, 'overview' | 'stop'> | undefined
  autopilot: Pick<AutopilotQuestions, 'answer'> | undefined
  inboxProfile: InboxProfile
}

/** So viele Unterhaltungen nennt die Liste, die neuesten zuerst; was dich braucht, fehlt nie. */
const ROWS = 200
/** So viele Nachrichten einer Unterhaltung und so viele Zeichen je Nachricht. */
const MESSAGES = 50
const BODY = 20_000
const EXCERPT = 200

function askOf(kind: InboxAttentionItem['kind']): InboxAsk {
  if (kind === 'decision_request') return 'decision'
  if (kind === 'permission-required') return 'permission'
  return isAccountHold(kind) ? 'account' : kind
}

/** Der Name zu einer Adresse, auch zu der eines Agenten, den es nicht mehr gibt. */
function naming(snapshot: InboxSnapshot) {
  const names = new Map(snapshot.profiles.map(({ id, name }) => [`agent:${id}`, name]))
  for (const { address, name } of contactsOf(snapshot)) names.set(address, name)
  return (address: string) => names.get(address) ?? address.slice(address.indexOf(':') + 1)
}

function glanceOf(
  thread: Thread,
  nameOf: (address: string) => string,
  asks: InboxAttentionItem | undefined,
  { deliveries, work }: { deliveries: readonly Delivery[]; work: readonly AgentWork[] }
): InboxGlance {
  const last = thread.messages.at(-1)
  const members = thread.participants.filter((address) => address.startsWith('agent:'))
  const lead = members[0]
  const question = thread.lifecycle === 'open' ? openQuestions(thread.messages).at(-1) : undefined
  const own = work.filter(({ chat }) => chat === thread.id)
  const running =
    deliveries.some(({ threadId, status }) => threadId === thread.id && status === 'running') ||
    own.some(({ state }) => state === 'running')
  const ask = asks ? askOf(asks.kind) : own.some(awaitsStart) ? ('approval' as const) : undefined
  return {
    id: thread.id,
    title: thread.title,
    members,
    ...(lead && { lead }),
    ...(thread.primary && { primary: true as const }),
    ...(last && last.from !== INBOX_OWNER && { latest: last.id }),
    ...(question && { prompt: shortened(question.body, EXCERPT), askedAt: Date.parse(question.createdAt) }),
    agents: thread.participants.filter((address) => address !== INBOX_OWNER).map(nameOf),
    updatedAt: Date.parse(last?.createdAt ?? thread.createdAt),
    excerpt: shortened((last?.body ?? thread.body).replace(/\s+/g, ' ').trim(), EXCERPT),
    ...(thread.lifecycle === 'archived' && { archived: true as const }),
    ...(ask && { asks: ask }),
    ...(running && { running: true as const })
  }
}

function messageOf(message: InboxMessage, nameOf: (address: string) => string, open: boolean): InboxMessageView {
  const { id, from, body, createdAt, question } = message
  return {
    id,
    at: Date.parse(createdAt),
    body: startOf(body, BODY),
    ...(from !== INBOX_OWNER && { from: nameOf(from) }),
    ...(body.length > BODY && { cut: true as const }),
    ...(open && {
      asks: {
        decision: message.kind === 'decision_request' && !!question?.options.length,
        options: question?.options ?? [],
        ...(question?.reason && { reason: question.reason }),
        ...(question?.impact && { impact: question.impact }),
        ...(question?.recommendation && { recommendation: question.recommendation })
      }
    })
  }
}

/** An wen es hier weitergeht: zuerst der Agent, der dir zuletzt schrieb. */
function contactsIn(thread: Thread, snapshot: InboxSnapshot): InboxContact[] {
  const here = contactsOf(snapshot).filter(({ address }) => thread.participants.includes(address))
  const last = thread.messages.findLast(({ from, to }) => from !== INBOX_OWNER && to.includes(INBOX_OWNER))?.from
  return here.toSorted((a, b) => Number(b.address === last) - Number(a.address === last))
}

const refusals: Partial<Record<string, InboxRefusal>> = {
  missing: 'missing',
  archived: 'archived',
  'run-ended': 'ended',
  'invalid-recipients': 'recipient',
  'invalid-fields': 'changed',
  'invalid-transition': 'changed',
  changed: 'changed'
}
/** Einen Grund, der auch nach dem Schreiben kommen kann, nennt das Handy „unklar“. */
const refused = (reason: string) => ({ reason: refusals[reason] ?? ('uncertain' as const) })
const settled = (chat: string, result: ChatWriteResult | { ok: true } | { reason: string }) =>
  'reason' in result ? refused(result.reason) : { value: { chat } }

export function phoneChats(parts: ChatParts): Chats {
  const { coordinator, delivery, writer, model } = parts
  const live = () => true

  async function opened(context: AbsolutePath) {
    const inbox = await openInbox(parts, context)
    if (!inbox) return
    await delivery.catchUp(inbox.root)
    const state = await delivery.read(inbox.root)
    const { deliveries } = state
    const agents = (await parts.agents?.overview(context, { recent: true })) ?? []
    const shipped = shippedIn(agents, inbox.snapshot.profiles)
    const attention = inboxAttention(inbox.snapshot, { deliveries }, model.reminders.read(inbox.root))
    const work = shipped?.work ?? []
    return { ...inbox, state, deliveries, shipped, work, attention, nameOf: naming(inbox.snapshot) }
  }

  /** Warum es hier kein Journal gibt; solange es arbeitet, nichts. */
  async function journalOf(root: AbsolutePath) {
    if (await delivery.journalFailed(root)) return 'failed'
    return delivery.waits(root) ? 'busy' : undefined
  }

  /** Eine Nachricht erwartet Antwort: Sonst begänne der Agent nichts, und am Handy stünde sie ungehört da. */
  const post = (
    context: AbsolutePath,
    { root, snapshot }: { root: AbsolutePath; snapshot: InboxSnapshot },
    key: string,
    { to, body }: Pick<Extract<InboxMove, { kind: 'send' }>, 'to' | 'body'>,
    chat?: string,
    initial?: { primary?: string; listeners?: string[] }
  ) => {
    const message = {
      idempotencyKey: key,
      to: [to],
      body,
      kind: 'question' as const,
      expectsResponse: true,
      references: []
    }
    return postFromInbox(
      {
        ...{ context, snapshot, writer, coordinator, live, inboxProfile: parts.inboxProfile },
        ...(initial && { initial }),
        // Ohne Fenster beginnt nur, was der Nutzer selbst schickt (remote-control/504).
        posted: (id) => delivery.send(root, id, context)
      },
      chat === undefined ? { ...message, mode: 'addressed' } : { ...message, threadId: chat }
    )
  }

  /** Der mitgelieferte Agent: Seine Aufträge heißen wie ihre Nachricht. */
  function controlShipped(
    { root, context }: { root: AbsolutePath; context: AbsolutePath },
    known: AgentWork,
    action: Extract<InboxMove, { kind: 'order' }>['action']
  ): { ok: true } | { reason: string } {
    const { chat, message } = known
    if (action === 'run' && awaitsStart(known)) {
      return delivery.begin(root, message) ? { ok: true } : { reason: 'changed' }
    }
    const ends = action === (known.state === 'running' ? 'stop' : 'cancel')
    const stopped = ends && parts.agents?.stop(context, { agent: SHIPPED_AGENT_ID, chat, message })
    return stopped ? { ok: true } : { reason: 'changed' }
  }

  async function control(
    context: AbsolutePath,
    {
      root,
      snapshot,
      deliveries,
      work
    }: { root: AbsolutePath; snapshot: InboxSnapshot; deliveries: readonly Delivery[]; work: readonly AgentWork[] },
    { chat, order, action }: Extract<InboxMove, { kind: 'order' }>
  ) {
    const row = deliveries.find(({ id, threadId }) => id === order && threadId === chat)
    const known = work.find((one) => one.message === order && one.chat === chat)
    if (!row && known) return controlShipped({ root, context }, known, action)
    if (!row)
      return (await startUnheard(delivery, root, snapshot, { id: order, action }, context)) ?? { reason: 'missing' }
    if (!isOpenDelivery(row) || !deliveryActions(row).includes(action)) return { reason: 'changed' }
    return delivery.control(root, { id: order, action })
  }

  /** Der Notstopp gilt wie in der App allen Ordnern, das Fortsetzen nur diesem. */
  async function halt(root: AbsolutePath, on: boolean) {
    if (on) return delivery.emergency()
    const { settings } = await delivery.read(root)
    return delivery.configure(root, { ...settings, paused: false })
  }

  async function begin(
    context: AbsolutePath,
    root: AbsolutePath,
    key: string,
    move: Extract<InboxMove, { kind: 'begin' }>,
    snapshot: InboxSnapshot
  ): ReturnType<Chats['act']> {
    if (move.primary) return beginMain(context, root, key, move)
    const listeners = move.listeners
    if (listeners?.some((address) => address === move.to || !contactsOf(snapshot).some((c) => c.address === address)))
      return { reason: 'recipient' }
    const sent = await post(
      context,
      { root, snapshot },
      key,
      move,
      undefined,
      listeners?.length ? { listeners } : undefined
    )
    return 'reason' in sent ? refused(sent.reason) : { value: { chat: sent.id } }
  }
  const first = new Map<string, Promise<void>>()
  async function beginMain(
    context: AbsolutePath,
    root: AbsolutePath,
    key: string,
    move: Extract<InboxMove, { kind: 'begin' }>
  ): ReturnType<Chats['act']> {
    if (move.listeners?.length) return { reason: 'changed' }
    const slot = JSON.stringify([root, move.to])
    const before = first.get(slot)
    let release = () => {}
    const turn = new Promise<void>((resolve) => {
      release = resolve
    })
    first.set(slot, turn)
    try {
      await before
      const inbox = await opened(context)
      if (!inbox || inbox.root !== root) return unavailable
      const existing = inbox.snapshot.threads.find((t) => t.primary && t.participants.includes(move.to))
      if (existing && existing.primary !== key) return { reason: 'changed' }
      const sent = await post(context, inbox, key, move, undefined, { primary: key })
      return 'reason' in sent ? refused(sent.reason) : { value: { chat: sent.id } }
    } finally {
      release()
      if (first.get(slot) === turn) first.delete(slot)
    }
  }
  return {
    async list({ root: context, search }) {
      const inbox = await opened(context)
      if (!inbox) return unavailable
      const { snapshot, attention, nameOf } = inbox
      const needle = search?.trim().toLowerCase()
      const rows = snapshot.threads
        .filter(
          (thread) =>
            !needle ||
            [thread.title, ...thread.participants.map(nameOf)].some((t) => t.toLowerCase().includes(needle)) ||
            thread.messages.some((m) => m.body.toLowerCase().includes(needle))
        )
        .map((thread) =>
          glanceOf(
            thread,
            nameOf,
            attention.find(({ threadId }) => threadId === thread.id),
            inbox
          )
        )
        .toSorted((a, b) => b.updatedAt - a.updatedAt)
        .filter(({ asks, primary }, at) => primary || asks || at < ROWS)
      const resting = restingOf(snapshot)
      return {
        value: {
          ...{ inbox: inbox.id, agentChats: true as const, rows, contacts: contactsOf(snapshot) },
          ...(resting.length && { resting })
        }
      }
    },
    async read({ root: context, id }) {
      const inbox = await opened(context)
      if (!inbox) return unavailable
      const { root, snapshot, attention, state, shipped, nameOf } = inbox
      const thread = snapshot.threads.find((item) => item.id === id)
      if (!thread) return { reason: 'missing' }
      const open = new Set(thread.lifecycle === 'open' ? openQuestions(thread.messages).map((item) => item.id) : [])
      const asks = attention.find(({ threadId }) => threadId === id)
      const { messages } = thread
      const from = Math.max(0, messages.length - MESSAGES)
      return {
        value: {
          glance: glanceOf(thread, nameOf, asks, inbox),
          // Eine offene Frage bleibt sichtbar, auch wenn seither viel geschrieben wurde.
          messages: messages
            .filter((message, at) => at >= from || open.has(message.id))
            .map((message) => messageOf(message, nameOf, open.has(message.id))),
          earlier: messages.filter((message, at) => at < from && !open.has(message.id)).length,
          orders: ordersOf(thread, {
            ...{ delivery: state, shipped, nameOf, inbox: snapshot, now: Date.now() },
            journal: state.journalAvailable ? undefined : await journalOf(root)
          }),
          halt: { paused: state.settings.paused },
          contacts: contactsIn(thread, snapshot)
        }
      }
    },
    async act({ root: context, key, move }) {
      const root = await coordinator?.writable(context)
      const inbox = root && (await opened(context))
      if (!inbox || inbox.root !== root) return unavailable
      const { snapshot, deliveries } = inbox
      if (move.kind === 'begin') return begin(context, root, key, move, snapshot)
      if (move.kind === 'send') return settled(move.chat, await post(context, inbox, key, move, move.chat))
      if (move.kind === 'order') return settled(move.chat, await control(context, inbox, move))
      if (move.kind === 'halt') return settled(move.chat, await halt(root, move.on))
      if (move.kind === 'archive') {
        if (move.on && snapshot.threads.some((t) => t.id === move.chat && t.primary)) return { reason: 'changed' }
        const change = { kind: move.on ? 'archive' : 'reopen' } as const
        return settled(move.chat, await writer.change(root, { threadId: move.chat, change }))
      }
      const { chat, message: messageId, option, note } = move
      const answer = { threadId: chat, messageId, action: { kind: 'answer' as const, option, note } }
      const options = { coordinator, context, deliveries, live }
      const answered = await answerInboxQuestion(writer, root, snapshot, answer, parts.autopilot, options)
      if ('ok' in answered) delivery.send(root, answered.id, context)
      return settled(chat, answered)
    }
  }
}
