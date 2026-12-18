import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { DeliveryRecord } from './delivery-journal'

type Chat = InboxSnapshot['threads'][number]

function excerpt(text: string, limit: number) {
  const bytes = Buffer.from(text, 'utf8')
  if (bytes.byteLength <= limit) return text
  // Das Ende enthält bei Übergaben den nächsten Schritt. Keine generierte Zusammenfassung.
  const tail = Math.floor(limit / 4)
  return bytes.subarray(0, limit - tail - 32).toString('utf8') + '\n[…]\n' + bytes.subarray(-tail).toString('utf8')
}

export function managedPrompt(
  profile: AgentProfile,
  thread: Chat,
  message: InboxMessage,
  selected: DeliveryRecord['history'],
  template?: string
) {
  const actor = 'agent:' + profile.id
  const expected = new Map(selected.map((item) => [item.id, item.fingerprint]))
  const permitted = thread.messages.filter(
    (item) => (item.from === actor || item.to.includes(actor)) && expected.get(item.id) === item.fingerprint
  )
  const parent = permitted.find((item) => item.id === message.replyTo)
  const history = permitted.filter((item) => item !== parent).slice(-10)
  const context = {
    kind: message.kind,
    continuation: message.continuation,
    expects_response: message.expectsResponse,
    context: message.context,
    references: message.references,
    question: message.question
  }
  return [
    'Role: ' + excerpt([profile.body, template].filter(Boolean).join('\n'), 8192),
    'Allowed recipients: ' +
      excerpt(profile.allowedTargets.filter((target) => thread.participants.includes(target)).join(', '), 2048),
    message.continuation
      ? 'For parallel delegation, provide one delegate decision with a body and unique allowed agent addresses in targets instead of target. The original continuation policy applies.'
      : '',
    'Thread: ' + thread.id + ' · Message: ' + message.id + ' · Actor: ' + actor,
    'Use read_thread only for this thread. send_message is for passive status updates. Return the final decision once as structured output.',
    'Assignment from ' + message.from + ':\n' + excerpt(message.body, 24576),
    'Requirements and references: ' + excerpt(JSON.stringify(context), 4096),
    parent ? 'Parent ' + parent.id + ':\n' + excerpt(parent.body, 4096) : '',
    'Recent history:\n' + history.map((item) => excerpt(item.from + '\n' + item.body, 1250)).join('\n\n')
  ]
    .filter(Boolean)
    .join('\n\n')
}
