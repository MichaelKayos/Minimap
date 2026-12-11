import * as v from 'valibot'
import { parseDocument, visit } from 'yaml'
import { agentProfileSchema, messageSchema, threadSchema, type InboxDiagnostic } from '../../shared/agent-inbox/model'
import { splitHead } from '../../shared/frontmatter'
import { isRecord } from '../../shared/util/as-object'
import { relativePath } from '../../shared/workflow/paths'
import { completeHandoff } from './handoff'

type ReadProblem = { reason: InboxDiagnostic['reason'] }

function frontmatter(source: string): { data: Record<string, unknown>; body: string } | ReadProblem {
  const head = splitHead(source)
  if (!head) return { reason: 'invalid-frontmatter' }
  try {
    const document = parseDocument(head.yaml, { schema: 'core', uniqueKeys: true })
    if (document.errors.length || document.warnings.length) return { reason: 'invalid-frontmatter' }
    let alias = false
    visit(document, {
      Alias() {
        alias = true
      }
    })
    if (alias) return { reason: 'invalid-frontmatter' }
    const data: unknown = document.toJS({ maxAliasCount: 0 })
    if (!isRecord(data)) return { reason: 'invalid-frontmatter' }
    if (data['schema_version'] !== 1) return { reason: 'unsupported-version' }
    return { data, body: head.body.trimEnd() }
  } catch {
    return { reason: 'invalid-frontmatter' }
  }
}

function read<S extends v.GenericSchema>(
  source: string,
  schema: S,
  fromFields: (data: Record<string, unknown>) => Record<string, unknown>
): v.InferOutput<S> | ReadProblem {
  const head = frontmatter(source)
  if ('reason' in head) return head
  const parsed = v.safeParse(schema, { ...fromFields(head.data), body: head.body })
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
    read(source, threadSchema, (data) => ({
      ...data,
      createdAt: data['created_at'],
      createdBy: data['created_by']
    }))
  )
}

export function readMessage(source: string): v.InferOutput<typeof messageSchema> | ReadProblem {
  const message = safeReferences(
    read(source, messageSchema, (data) => ({
      ...data,
      createdAt: data['created_at'],
      threadId: data['thread_id'],
      replyTo: data['reply_to'],
      correlationId: data['correlation_id'],
      expectsResponse: data['expects_response'],
      questionAction: data['question_action'],
      sessionId: data['session_id']
    }))
  )
  if (!('reason' in message) && message.kind === 'handoff' && !completeHandoff(message))
    return { reason: 'invalid-fields' }
  return message
}

export function readProfile(source: string) {
  return read(source, agentProfileSchema, (data) => ({
    ...data,
    allowedTargets: data['allowed_targets'],
    capabilityProfile: data['capability_profile'],
    maxConcurrentRuns: data['max_concurrent_runs']
  }))
}
