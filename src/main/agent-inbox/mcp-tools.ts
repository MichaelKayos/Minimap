import * as v from 'valibot'
import { toJsonSchema } from '@valibot/to-json-schema'
import { inboxIdSchema as id, messageSchema, prioritySchema } from '../../shared/agent-inbox/model'
import { profileIdSchema } from '../../shared/agent-profiles/model'
import { registrationSchema } from '../../shared/agent-inbox/access'

const name = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(128))
const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(8000))
const strings = v.pipe(v.array(text), v.maxLength(32))
const positive = (max: number) => v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(max))
const page = { cursor: v.optional(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))), limit: v.optional(positive(100), 20) }
const write = { idempotency_key: v.pipe(v.string(), v.nonEmpty(), v.maxLength(256)) }
const fields = messageSchema.entries
const destination = {
  ...write,
  to: fields.to,
  thread_id: v.optional(id),
  title: v.optional(text),
  context: fields.context,
  references: fields.references,
  priority: v.optional(prioritySchema)
}

function tool<const Name extends string, const Fields extends v.ObjectEntries>(
  name: Name,
  description: string,
  fields: Fields
) {
  const args = v.strictObject(fields)
  const request = v.strictObject({ name: v.literal(name), arguments: args })
  return { name, description, request }
}
const tools = [
  tool('get_inbox_info', 'Check the inbox protocol version and your current access.', {
    versions: v.optional(v.array(v.number()))
  }),
  tool('register_agent', 'Request inbox access for this connection.', {
    ...write,
    agent_id: v.optional(profileIdSchema),
    name,
    capabilities: v.optional(v.pipe(v.array(profileIdSchema), v.maxLength(50)), []),
    rights: registrationSchema.entries.rights,
    targets: registrationSchema.entries.targets,
    duration_ms: v.optional(positive(86400000))
  }),
  tool('list_agents', 'Find permitted recipients and their capabilities.', {
    ...page,
    capability: v.optional(profileIdSchema),
    query: v.optional(name)
  }),
  tool('list_threads', 'List conversations visible to you.', {
    ...page,
    lifecycle: v.optional(v.picklist(['open', 'archived'])),
    query: v.optional(name)
  }),
  tool('read_thread', 'Read visible messages in one conversation.', { ...page, thread_id: id }),
  tool('list_messages', 'Read your mailbox without claiming work.', {
    ...page,
    state: v.optional(
      v.picklist([
        'queued',
        'claimed',
        'running',
        'completed',
        'failed',
        'uncertain',
        'waiting',
        'passive',
        'declined',
        'blocked',
        'question',
        'reassigned'
      ])
    )
  }),
  tool('send_message', 'Publish a message.', {
    ...destination,
    kind: v.picklist(['message', 'question', 'assignment', 'status']),
    body: fields.body,
    expects_response: v.optional(v.boolean(), false)
  }),
  tool('reply', 'Reply to a received message.', {
    ...write,
    parent_id: id,
    body: fields.body,
    claim_id: v.optional(id),
    expects_response: v.optional(v.boolean(), false)
  }),
  tool('delegate', 'Publish a structured handoff to permitted recipients.', {
    ...destination,
    parent_id: v.optional(id),
    continuation: fields.continuation,
    goal: text,
    source: text,
    decisions: strings,
    artifacts: strings,
    open_questions: strings,
    next_step: text
  }),
  tool('ask_human', 'Ask the human owner for a decision.', {
    ...write,
    thread_id: v.optional(id),
    question: text,
    context: fields.context,
    reason: text,
    impact: text,
    options: v.pipe(v.array(name), v.maxLength(20)),
    recommendation: v.optional(text),
    priority: destination.priority,
    waiting: v.optional(v.pipe(v.array(name), v.maxLength(20)))
  }),
  tool(
    'claim_delivery',
    'Claim an assignment addressed to you before starting it. The claim expires after lease_ms (default 60 seconds) unless you acknowledge started.',
    {
      ...write,
      delivery_id: id,
      expected_revision: positive(Number.MAX_SAFE_INTEGER),
      lease_ms: v.optional(positive(86400000), 60000)
    }
  ),
  tool(
    'acknowledge',
    'Acknowledge receipt, start, progress, or completion of an assignment. started and working extend the claim to lease_ms from now (default 15 minutes). Send working before expires_at while you are still busy. After expiry the outcome is uncertain and completion is refused.',
    {
      ...write,
      delivery_id: id,
      claim_id: id,
      phase: v.picklist(['received', 'started', 'working', 'completed', 'failed']),
      lease_ms: v.optional(positive(86400000), 900000),
      result_id: v.optional(id)
    }
  ),
  tool('wait_for_reply', 'Wait for a reply to your message.', {
    parent_id: id,
    timeout_ms: v.optional(positive(20000), 5000)
  }),
  tool('delivery_status', 'Check delivery status by message ID or delivery ID.', {
    message_id: v.optional(id),
    delivery_id: v.optional(id)
  })
] as const
export const inboxMcpTools = tools.map(({ name, description, request }) => ({
  name,
  description,
  inputSchema: toJsonSchema(request.entries.arguments, {
    typeMode: 'input',
    errorMode: 'throw',
    ignoreActions: ['trim', 'check']
  })
}))
const requestSchema = v.variant(
  'name',
  tools.map((tool) => tool.request)
)
export type ToolCall = v.InferOutput<typeof requestSchema>
export type ArgumentsOf<K extends ToolCall['name']> = Extract<ToolCall, { name: K }>['arguments']
export function parseCall(value: unknown) {
  const parsed = v.safeParse(requestSchema, value)
  if (parsed.success) return parsed.output
}
