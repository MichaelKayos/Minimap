import * as v from 'valibot'
import { messageSchema, threadSchema, type InboxDiagnostic } from '../../shared/agent-inbox/model'
import { inboxProtocolV2 } from '../../shared/agent-inbox/protocol'
import { readFrontmatter, readProfileDocument } from '../../shared/agent-profiles/read'
import { relativePath } from '../../shared/workflow/paths'
import { completeHandoff } from './handoff'

type ReadProblem = { reason: InboxDiagnostic['reason'] }

type DocumentKind = 'thread' | 'message' | 'profile'

function validVersion(kind: 'thread' | 'message', data: Record<string, unknown>): ReadProblem | undefined {
  const version = data['schema_version']
  if (version === 1) return undefined
  if (version !== 2) return { reason: 'unsupported-version' }
  if (kind === 'message') {
    const message = v.safeParse(inboxProtocolV2.message, data)
    if (!message.success) return { reason: 'invalid-fields' }
    if (message.output.context?.artifacts?.some((path) => !relativePath(path))) return { reason: 'unsafe-reference' }
  } else if (!v.is(inboxProtocolV2.thread, data)) return { reason: 'invalid-fields' }
}

/** Den Kopf eines Profils liest der Kern (`src/shared/agent-profiles/read.ts`), Gespräche und Nachrichten die Inbox. */
export function readDocument(
  kind: DocumentKind,
  source: string
): { data: Record<string, unknown>; body: string } | ReadProblem {
  return kind === 'profile' ? readProfileDocument(source) : readFrontmatter(source, (data) => validVersion(kind, data))
}

function read<S extends v.GenericSchema>(
  kind: DocumentKind,
  source: string,
  schema: S,
  fromFields: (data: Record<string, unknown>) => Record<string, unknown>
): v.InferOutput<S> | ReadProblem {
  const head = readDocument(kind, source)
  if ('reason' in head) return head
  const parsed = v.safeParse(schema, {
    ...fromFields(head.data),
    schemaVersion: head.data['schema_version'] === 2 ? 2 : undefined,
    body: head.body
  })
  return parsed.success ? parsed.output : { reason: 'invalid-fields' }
}

function safeReferences<T extends Pick<v.InferOutput<typeof threadSchema>, 'references'>>(
  read: T | ReadProblem
): T | ReadProblem {
  if ('reason' in read) return read
  const references = read.references.map((reference) => {
    if (reference.kind === 'epic') return reference
    const path = relativePath(reference.path)
    return path === undefined ? undefined : { ...reference, path }
  })
  if (references.some((reference) => reference === undefined)) return { reason: 'unsafe-reference' }
  return { ...read, references: references.flatMap((reference) => (reference ? [reference] : [])) }
}

export function readThread(source: string) {
  return safeReferences(
    read('thread', source, threadSchema, (data) => ({
      ...data,
      createdAt: data['created_at'],
      createdBy: data['created_by']
    }))
  )
}

export function readMessage(source: string): v.InferOutput<typeof messageSchema> | ReadProblem {
  const message = safeReferences(
    read('message', source, messageSchema, (data) => ({
      ...data,
      createdAt: data['created_at'],
      threadId: data['thread_id'],
      replyTo: data['reply_to'],
      correlationId: data['correlation_id'],
      expectsResponse: data['expects_response'],
      questionAction: data['question_action'],
      context: data['schema_version'] === 2 ? data['context'] : undefined,
      continuation: data['schema_version'] === 2 ? data['continuation'] : undefined,
      sessionId: data['schema_version'] === 1 ? data['session_id'] : undefined
    }))
  )
  if (!('reason' in message) && message.kind === 'handoff' && !completeHandoff(message))
    return { reason: 'invalid-fields' }
  return message
}
