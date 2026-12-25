import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import { assignmentInput, managedInboxPrompt } from '../../shared/prompts/inbox'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { DeliveryRecord } from './delivery-journal'

type Chat = InboxSnapshot['threads'][number]

/**
 * Der verwaltete Kontext: nur Nachrichten, die der Agent sehen darf und deren Fingerabdruck beim Reservieren galt,
 * die Elternnachricht eigens, dann die letzten zehn. Wortlaut und Kürzen in `shared/prompts/inbox.ts`.
 */
export function managedPrompt(
  profile: AgentProfile,
  thread: Chat,
  message: InboxMessage,
  selected: DeliveryRecord['history'],
  template: string | undefined,
  text: PromptTextOf
) {
  const actor = 'agent:' + profile.id
  const expected = new Map(selected.map((item) => [item.id, item.fingerprint]))
  const permitted = thread.messages.filter(
    (item) => (item.from === actor || item.to.includes(actor)) && expected.get(item.id) === item.fingerprint
  )
  const parent = permitted.find((item) => item.id === message.replyTo)
  const context = {
    kind: message.kind,
    continuation: message.continuation,
    expects_response: message.expectsResponse,
    context: message.context,
    references: message.references,
    question: message.question,
    priority: message.priority
  }
  return managedInboxPrompt(
    {
      role: profile.body,
      template,
      recipients: profile.allowedTargets.filter((target) => thread.participants.includes(target)),
      from: message.from,
      assignment: assignmentInput(message.body, message.references),
      history: permitted.filter((item) => item !== parent).slice(-10),
      thread: thread.id,
      message: message.id,
      actor,
      delegation: !!message.continuation,
      requirements: JSON.stringify(context),
      parent
    },
    text
  )
}
