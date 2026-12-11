import { createHash } from 'node:crypto'
import type { ChatWriteResult } from '../../shared/agent-inbox/chat-writes'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import { forwardTargets, INBOX_OWNER, openQuestions, type QuestionAction } from '../../shared/agent-inbox/questions'
import type { AbsolutePath } from '../../shared/brands'
import type { AutopilotQuestions } from './autopilot-questions'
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
  if (action.kind === 'forward') return [question.body, action.note].filter(Boolean).join('\n\n')
  const options = question.question?.options ?? []
  if (!options.length) return action.note || undefined
  const option = action.option === undefined ? undefined : options[action.option]
  return option ? [option, action.note].filter(Boolean).join('\n\n') : undefined
}

function actionRecipient(question: InboxMessage, action: QuestionAction['action']): string {
  if (action.kind === 'forward') return action.recipient
  return action.kind === 'dismiss' && !action.inform ? INBOX_OWNER : question.from
}

function activates(action: QuestionAction['action'], recipient: string, profiles: InboxSnapshot['profiles']): boolean {
  if (action.kind === 'dismiss') return false
  return profiles.some(
    (profile) =>
      'agent:' + profile.id === recipient &&
      profile.activation !== 'disabled' &&
      (action.kind === 'forward' || profile.allowedTargets.includes(INBOX_OWNER))
  )
}

function actionKind(question: InboxMessage, action: QuestionAction['action']): InboxMessage['kind'] {
  if (action.kind === 'forward') return 'question'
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
  if (action.kind === 'forward' && !forwardTargets(thread, question, profiles).includes(to)) return undefined
  return {
    id: resolutionId(question.id),
    threadId: thread.id,
    createdAt: new Date().toISOString(),
    kind: actionKind(question, action),
    from: INBOX_OWNER,
    to: [to],
    questionAction: action.kind,
    replyTo: question.id,
    correlationId: question.correlationId,
    references: question.references,
    question: action.kind === 'forward' ? question.question : undefined,
    expectsResponse: activates(action, to, profiles),
    body
  }
}

export async function answerInboxQuestion(
  writer: Pick<InboxThreadWriter, 'publishMessage'>,
  root: AbsolutePath,
  snapshot: InboxSnapshot,
  { threadId, messageId, action }: QuestionAction,
  autopilot?: Pick<AutopilotQuestions, 'owns' | 'prepareAnswer'>
): Promise<ChatWriteResult> {
  const thread = snapshot.threads.find(({ id }) => id === threadId)
  if (!thread) return Promise.resolve({ reason: 'missing' })
  if (thread.lifecycle !== 'open') return Promise.resolve({ reason: 'archived' })
  const question = openQuestions(thread.messages).find(({ id }) => id === messageId)
  if (!question || !thread.participants.includes(INBOX_OWNER)) return Promise.resolve({ reason: 'missing' })
  const message = authorAction(thread, question, action, snapshot.profiles)
  if (!message) return { reason: 'invalid-fields' }
  if (action.kind === 'answer' && autopilot && (await autopilot.owns(root, snapshot, question))) {
    if (!(await autopilot.prepareAnswer(root, snapshot, question, message))) return { reason: 'failed' }
    return writer.publishMessage(root, { ...message, expectsResponse: false })
  }
  return writer.publishMessage(root, message)
}
