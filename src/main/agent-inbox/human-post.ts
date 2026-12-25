import { createAccessStore } from './access'
import type { InboxProfile } from '../ports/inbox-profile'
import { randomUUID } from 'node:crypto'
import { SHIPPED_AGENT_ADDRESS } from '../../shared/agent-profiles/shipped-agent'
import type { AbsolutePath } from '../../shared/brands'
import type { ChatWriteResult, NewChatInput, SendChatMessage } from '../../shared/agent-inbox/chat-writes'
import type { PublicationRequest } from './publication'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import { INBOX_OWNER } from '../../shared/agent-inbox/questions'
import type { InboxCoordinator } from './coordinator'
import type { InboxThreadWriter } from './thread-writer'

type Input = NewChatInput | SendChatMessage
type Context = {
  context: AbsolutePath
  snapshot: InboxSnapshot | undefined
  writer: Pick<InboxThreadWriter, 'create' | 'send'>
  coordinator: Pick<InboxCoordinator, 'resolve' | 'publish'> | undefined
  live: () => boolean
  inboxProfile?: InboxProfile | undefined
}
const unavailable = { reason: 'unavailable' } as const

function canReceive(snapshot: InboxSnapshot, id: string, inboxId: string, data?: InboxProfile) {
  const profile = snapshot.profiles.find((agent) => 'agent:' + agent.id === id)
  if (profile) return profile.provider === 'mailbox' || profile.activation !== 'disabled'
  // Der mitgelieferte Agent hat kein Profil im Projekt; ein Profil mit seiner Kennung gilt darüber vor ihm.
  if (id === SHIPPED_AGENT_ADDRESS) return true
  if (!data) return false
  const access = createAccessStore(data).list(inboxId)
  return (
    'value' in access &&
    access.value.grants.some(
      (g) =>
        g.state === 'approved' &&
        g.requested.provider === 'temporary' &&
        g.requested.until !== undefined &&
        g.requested.actor === id &&
        g.requested.rights.includes('read')
    )
  )
}

function validatedParent(snapshot: InboxSnapshot, input: SendChatMessage) {
  const thread = snapshot.threads.find((item) => item.id === input.threadId)
  if (!thread) return { reason: 'missing' } as const
  if (thread.lifecycle !== 'open') return { reason: 'archived' } as const
  const parent = input.replyTo ? thread.messages.find((m) => m.id === input.replyTo) : undefined
  if (input.replyTo && !parent) return { reason: 'invalid-fields' } as const
  if (!input.to.every((id) => thread.participants.includes(id))) return { reason: 'invalid-recipients' } as const
  return { thread, parent }
}

function commandFor(inboxId: string, input: Input, parent?: InboxMessage): PublicationRequest {
  return {
    inboxId,
    actor: INBOX_OWNER,
    idempotencyKey: input.idempotencyKey ?? randomUUID(),
    ...('threadId' in input ? { threadId: input.threadId } : { title: input.title, mode: input.mode }),
    to: input.to,
    body: input.body,
    kind: input.kind,
    expectsResponse: input.expectsResponse,
    continuation:
      input.expectsResponse && ['assignment', 'handoff'].includes(input.kind) ? input.continuation : undefined,
    priority: input.priority,
    round: 'threadId' in input ? input.round : input.mode === 'round',
    references: input.references,
    replyTo: parent?.id ?? null,
    correlationId: parent?.correlationId
  }
}
function refusal(receipt: { reason: string }): ChatWriteResult {
  if (receipt.reason === 'conflict') return { reason: 'changed' }
  if (
    receipt.reason === 'unsafe-reference' ||
    receipt.reason === 'invalid-fields' ||
    receipt.reason === 'archived' ||
    receipt.reason === 'invalid-recipients'
  )
    return { reason: receipt.reason }
  return unavailable
}

/** Absender, Zielstamm und Antwortkette stammen aus dem bestätigten Fenster und dem Lesemodell. */
export async function postFromInbox(parts: Context, input: Input): Promise<ChatWriteResult> {
  const { context, writer, coordinator, snapshot, live } = parts
  if (!live()) return unavailable
  if (!coordinator) return 'threadId' in input ? writer.send(context, input) : writer.create(context, input)
  if (!snapshot) return unavailable
  const current = 'threadId' in input ? validatedParent(snapshot, input) : undefined
  if (current?.reason) return { reason: current.reason }
  const binding = await coordinator.resolve(context)
  if ('reason' in binding || !live()) return unavailable
  if ('threadId' in input && current?.thread.schemaVersion !== 2) return writer.send(binding.value.root, input)
  const permitted = () => input.to.every((id) => canReceive(snapshot, id, binding.value.id, parts.inboxProfile))
  if (!permitted()) return { reason: 'invalid-recipients' }
  const receipt = await coordinator.publish(
    context,
    commandFor(binding.value.id, input, current?.parent),
    async () => live() && permitted()
  )
  if ('reason' in receipt) return refusal(receipt)
  return { ok: true, id: 'threadId' in input ? receipt.messageId : receipt.threadId }
}
