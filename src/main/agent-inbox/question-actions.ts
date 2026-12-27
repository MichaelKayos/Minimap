import { createHash } from 'node:crypto'
import type { ChatWriteResult } from '../../shared/agent-inbox/chat-writes'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { Delivery } from '../../shared/agent-inbox/delivery'
import type { InboxCoordinator } from './coordinator'
import {
  forwardTargets,
  personalApproval,
  INBOX_OWNER,
  openQuestions,
  type QuestionAction
} from '../../shared/agent-inbox/questions'
import type { AbsolutePath } from '../../shared/brands'
import type { AutopilotQuestions, Published } from './autopilot-questions'
import type { InboxThreadWriter } from './thread-writer'

type Chat = InboxSnapshot['threads'][number]
type PublishedMessage = Parameters<InboxThreadWriter['publishMessage']>[1]

/** Dieselbe Frage hat pro Empfänger eine feste Antwortdatei, auch wenn zwei Fenster gleichzeitig schreiben. */
function resolutionId(questionId: string): string {
  const hash = createHash('sha256')
    .update('minimap-inbox-answer:' + questionId + ':' + INBOX_OWNER)
    .digest('hex')
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}

function actionBody(question: InboxMessage, action: QuestionAction['action']): string | undefined {
  if (action.kind === 'dismiss') return action.reason
  if (action.kind === 'forward' || action.kind === 'advice')
    return [question.body, action.note].filter(Boolean).join('\n\n')
  const options = question.question?.options ?? []
  if (!options.length || (question.kind === 'question' && action.option === undefined))
    return action.note.trim() || undefined
  const option = action.option === undefined ? undefined : options[action.option]
  return option ? [option, action.note].filter(Boolean).join('\n\n') : undefined
}

function actionRecipient(question: InboxMessage, action: QuestionAction['action']): string {
  if (action.kind === 'forward' || action.kind === 'advice') return action.recipient
  return action.kind === 'dismiss' && !action.inform ? INBOX_OWNER : question.from
}

function activates(action: QuestionAction['action'], recipient: string, profiles: InboxSnapshot['profiles']): boolean {
  if (action.kind === 'dismiss') return false
  return profiles.some(
    (profile) =>
      'agent:' + profile.id === recipient &&
      (profile.activation !== 'disabled' || profile.provider === 'mailbox') &&
      (action.kind === 'forward' ||
        action.kind === 'advice' ||
        profile.provider === 'mailbox' ||
        profile.allowedTargets.includes(INBOX_OWNER))
  )
}

function actionKind(question: InboxMessage, action: QuestionAction['action']): InboxMessage['kind'] {
  if (action.kind === 'forward' || action.kind === 'advice') return 'question'
  if (action.kind === 'dismiss') return 'status'
  return question.kind === 'decision_request' ? 'decision' : 'response'
}

function authorAction(
  thread: Chat,
  question: InboxMessage,
  action: QuestionAction['action'],
  profiles: InboxSnapshot['profiles']
): PublishedMessage | undefined {
  const body = actionBody(question, action)
  const to = actionRecipient(question, action)
  if (!body || !thread.participants.includes(to)) return undefined
  const delegate = action.kind === 'forward' || action.kind === 'advice'
  if (delegate && !forwardTargets(thread, question, profiles).includes(to)) return undefined
  const id = resolutionId(action.kind === 'advice' ? question.id + ':advice:' + to : question.id)
  return {
    id,
    threadId: thread.id,
    createdAt: new Date().toISOString(),
    kind: actionKind(question, action),
    from: INBOX_OWNER,
    to: [to],
    questionAction: action.kind,
    replyTo: question.id,
    correlationId: action.kind === 'advice' && thread.schemaVersion !== 2 ? id : question.correlationId,
    references: question.references,
    question: delegate ? question.question : undefined,
    expectsResponse: activates(action, to, profiles),
    body
  }
}

type Publication = {
  coordinator?: Pick<InboxCoordinator, 'resolve' | 'publish'> | undefined
  context?: AbsolutePath | undefined
  live?: () => boolean
  deliveries: Delivery[]
}

/** Diese Gründe nennt das Veröffentlichen nur, bevor es eine Datei anlegt; jeder andere kann auch danach kommen. */
const BEFORE_WRITING: readonly string[] = [
  'conflict',
  'busy',
  'invalid-fields',
  'invalid-recipients',
  'unsafe-reference',
  'too-large',
  'archived'
]
const untouchedBy = (reason: string) => (BEFORE_WRITING.includes(reason) ? { untouched: true as const } : {})

async function publishAction(root: AbsolutePath, message: PublishedMessage, options: Publication): Promise<Published> {
  const { coordinator, context, live } = options
  if (!coordinator || !context || !live?.()) return { reason: 'unavailable', untouched: true }
  const resolved = await coordinator.resolve(context)
  if ('reason' in resolved || resolved.value.root !== root || !live()) return { reason: 'unavailable', untouched: true }
  const receipt = await coordinator.publish(
    context,
    {
      inboxId: resolved.value.id,
      actor: INBOX_OWNER,
      idempotencyKey: message.id,
      threadId: message.threadId,
      kind: message.kind,
      to: message.to,
      body: message.body,
      replyTo: message.replyTo,
      correlationId: message.correlationId,
      references: message.references,
      questionAction: message.questionAction,
      question: message.question,
      expectsResponse: message.expectsResponse
    },
    async () => live()
  )
  if ('reason' in receipt)
    return { reason: receipt.reason === 'conflict' ? 'changed' : 'unavailable', ...untouchedBy(receipt.reason) }
  return { ok: true, id: receipt.messageId }
}

export async function answerInboxQuestion(
  writer: Pick<InboxThreadWriter, 'publishMessage'>,
  root: AbsolutePath,
  snapshot: InboxSnapshot,
  { threadId, messageId, action }: QuestionAction,
  autopilot?: Pick<AutopilotQuestions, 'answer'>,
  options: Publication = { deliveries: [] }
): Promise<ChatWriteResult> {
  const thread = snapshot.threads.find(({ id }) => id === threadId)
  if (!thread) return Promise.resolve({ reason: 'missing' })
  if (thread.lifecycle !== 'open') return Promise.resolve({ reason: 'archived' })
  const question = openQuestions(thread.messages).find(({ id }) => id === messageId)
  if (!question || !thread.participants.includes(INBOX_OWNER)) return Promise.resolve({ reason: 'missing' })
  if ((action.kind === 'forward' || action.kind === 'advice') && personalApproval(question, options.deliveries))
    return { reason: 'invalid-fields' }
  const message = authorAction(thread, question, action, snapshot.profiles)
  if (!message) return { reason: 'invalid-fields' }
  const publish = async (sent: PublishedMessage): Promise<Published> => {
    if (thread.schemaVersion === 2 || question.schemaVersion === 2) return publishAction(root, sent, options)
    const written = await writer.publishMessage(root, sent)
    return 'reason' in written ? { ...written, ...untouchedBy(written.reason) } : written
  }
  // Die Antwort auf die Frage eines Autopilot-Laufs setzt dessen Session fort; kein Agent bekommt sie zugestellt.
  const resumed =
    action.kind === 'answer' &&
    (await autopilot?.answer(root, snapshot, question, { id: message.id, body: message.body }, () =>
      publish({ ...message, expectsResponse: false })
    ))
  const { untouched: _untouched, ...result } = resumed || (await publish(message))
  return result
}
