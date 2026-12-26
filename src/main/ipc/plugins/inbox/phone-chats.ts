/**
 * Die Unterhaltungen der Inbox als Fähigkeit `inbox-chats` (remote-control/80). Geschrieben wird auf denselben Wegen wie
 * am Rechner: Fragen beantwortet `answerInboxQuestion`, Nachrichten veröffentlicht `postFromInbox`.
 */
import type { ChatWriteResult } from '../../../../shared/agent-inbox/chat-writes'
import type { Delivery } from '../../../../shared/agent-inbox/delivery'
import { deliveryActions, isOpenDelivery, needsDecision } from '../../../../shared/agent-inbox/delivery-actions'
import type { InboxMessage, InboxSnapshot } from '../../../../shared/agent-inbox/model'
import { INBOX_OWNER, inboxAttention, openQuestions } from '../../../../shared/agent-inbox/questions'
import type { InboxAttentionItem } from '../../../../shared/agent-inbox/questions'
import type { AbsolutePath } from '../../../../shared/brands'
import type { ImplOf } from '../../../../shared/capabilities'
import { isAccountHold } from '../../../../shared/cli-calls/types'
import type {
  InboxAsk,
  InboxContact,
  InboxGlance,
  InboxMessageView,
  InboxMove,
  InboxOrder,
  InboxRefusal
} from '../../../../shared/inbox-view'
import { shortened, startOf } from '../../../../shared/util/cut-text'
import {
  answerInboxQuestion,
  postFromInbox,
  type AutopilotQuestions,
  type InboxDelivery,
  type InboxThreadWriter
} from '../../../agent-inbox'
import type { InboxProfile } from '../../../ports/inbox-profile'
import { contactsOf, openInbox, unavailable, type InboxSources } from './phone-root'

type Chats = ImplOf<'inbox-chats', 'main'>
type Thread = InboxSnapshot['threads'][number]
interface ChatParts extends InboxSources {
  writer: Pick<InboxThreadWriter, 'create' | 'send' | 'publishMessage' | 'change'>
  delivery: Pick<InboxDelivery, 'read' | 'control'>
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
  deliveries: readonly Delivery[]
): InboxGlance {
  const last = thread.messages.at(-1)
  const running = deliveries.some(({ threadId, status }) => threadId === thread.id && status === 'running')
  return {
    id: thread.id,
    title: thread.title,
    agents: thread.participants.filter((address) => address !== INBOX_OWNER).map(nameOf),
    updatedAt: Date.parse(last?.createdAt ?? thread.createdAt),
    excerpt: shortened((last?.body ?? thread.body).replace(/\s+/g, ' ').trim(), EXCERPT),
    ...(thread.lifecycle === 'archived' && { archived: true as const }),
    ...(asks && { asks: askOf(asks.kind) }),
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

function orderOf(row: Delivery, nameOf: (address: string) => string): InboxOrder[] {
  const { id, recipient, status } = row
  if (status === 'completed' || status === 'canceled') return []
  // Ein bestätigtes Ende ist schon eine Entscheidung; eine verlangte Freigabe steht als offene Frage da.
  if (row.reason === 'resolved' || row.reason === 'permission-required') return []
  return [
    {
      id,
      agent: nameOf(`agent:${recipient}`),
      state: status === 'awaiting_approval' ? 'approval' : status,
      actions: [...deliveryActions(row)],
      ...(needsDecision(row) && { elsewhere: true as const })
    }
  ]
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
    const { deliveries } = await delivery.read(inbox.root)
    const attention = inboxAttention(inbox.snapshot, { deliveries }, model.reminders.read(inbox.root))
    return { ...inbox, deliveries, attention, nameOf: naming(inbox.snapshot) }
  }

  /** Eine Nachricht erwartet Antwort: Sonst begänne der Agent nichts, und am Handy stünde sie ungehört da. */
  const post = (
    context: AbsolutePath,
    snapshot: InboxSnapshot,
    key: string,
    { to, body }: Pick<Extract<InboxMove, { kind: 'send' }>, 'to' | 'body'>,
    chat?: string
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
      { context, snapshot, writer, coordinator, live, inboxProfile: parts.inboxProfile },
      chat === undefined ? { ...message, mode: 'addressed' } : { ...message, threadId: chat }
    )
  }

  async function control(
    root: AbsolutePath,
    deliveries: readonly Delivery[],
    { chat, order, action }: Extract<InboxMove, { kind: 'order' }>
  ) {
    const row = deliveries.find(({ id, threadId }) => id === order && threadId === chat)
    if (!row) return { reason: 'missing' }
    if (!isOpenDelivery(row) || !deliveryActions(row).includes(action)) return { reason: 'changed' }
    return delivery.control(root, { id: order, action })
  }

  return {
    async list({ root: context }) {
      const inbox = await opened(context)
      if (!inbox) return unavailable
      const { snapshot, attention, deliveries, nameOf } = inbox
      const rows = snapshot.threads
        .map((thread) =>
          glanceOf(
            thread,
            nameOf,
            attention.find(({ threadId }) => threadId === thread.id),
            deliveries
          )
        )
        .toSorted((a, b) => b.updatedAt - a.updatedAt)
        .filter(({ asks }, at) => asks || at < ROWS)
      return { value: { inbox: inbox.id, rows, contacts: contactsOf(snapshot) } }
    },
    async read({ root: context, id }) {
      const inbox = await opened(context)
      if (!inbox) return unavailable
      const { snapshot, attention, deliveries, nameOf } = inbox
      const thread = snapshot.threads.find((item) => item.id === id)
      if (!thread) return { reason: 'missing' }
      const open = new Set(thread.lifecycle === 'open' ? openQuestions(thread.messages).map((item) => item.id) : [])
      const asks = attention.find(({ threadId }) => threadId === id)
      const { messages } = thread
      const from = Math.max(0, messages.length - MESSAGES)
      return {
        value: {
          glance: glanceOf(thread, nameOf, asks, deliveries),
          // Eine offene Frage bleibt sichtbar, auch wenn seither viel geschrieben wurde.
          messages: messages
            .filter((message, at) => at >= from || open.has(message.id))
            .map((message) => messageOf(message, nameOf, open.has(message.id))),
          earlier: messages.filter((message, at) => at < from && !open.has(message.id)).length,
          orders: deliveries.filter(({ threadId }) => threadId === id).flatMap((row) => orderOf(row, nameOf)),
          contacts: contactsIn(thread, snapshot)
        }
      }
    },
    async act({ root: context, key, move }) {
      const root = await coordinator?.writable(context)
      const inbox = root && (await opened(context))
      if (!inbox || inbox.root !== root) return unavailable
      const { snapshot, deliveries } = inbox
      if (move.kind === 'begin') {
        const sent = await post(context, snapshot, key, move)
        return 'reason' in sent ? refused(sent.reason) : { value: { chat: sent.id } }
      }
      if (move.kind === 'send') return settled(move.chat, await post(context, snapshot, key, move, move.chat))
      if (move.kind === 'order') return settled(move.chat, await control(root, deliveries, move))
      if (move.kind === 'archive') {
        const change = { kind: move.on ? 'archive' : 'reopen' } as const
        return settled(move.chat, await writer.change(root, { threadId: move.chat, change }))
      }
      const { chat, message: messageId, option, note } = move
      const answer = { threadId: chat, messageId, action: { kind: 'answer' as const, option, note } }
      const options = { coordinator, context, deliveries, live }
      return settled(chat, await answerInboxQuestion(writer, root, snapshot, answer, parts.autopilot, options))
    }
  }
}
