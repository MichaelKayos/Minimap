import { createHash } from 'node:crypto'
import { stringify } from 'yaml'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { coversCapability } from '../../shared/agent-provider'
import { agentProfileFile } from '../../shared/agent-profiles/files'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import {
  inboxProfileId,
  profileWriteSchema,
  type InboxProfileFields,
  type InboxProfilePreview,
  type InboxProfileWrite,
  type InboxProfileWriteResult
} from '../../shared/agent-inbox/profile-edit'
import type { EnvironmentFiles } from '../ports/environment-files'
import { profileFolder, profileWithId as sameProfile, readAgentProfile } from '../agent-profiles'
import { readDocument } from './markdown'

type InboxProfileFiles = Pick<EnvironmentFiles, 'kind' | 'makeFolder' | 'readText' | 'update'>
const limits = { maxBytes: 65_536 }

function markdownFor(
  fields: InboxProfileFields,
  id: string,
  concurrent: number,
  previous: Record<string, unknown> = {}
): string {
  const provider = fields.provider ?? previous['provider'] ?? 'claude-code'
  const mailbox = provider === 'mailbox'
  const header = stringify({
    ...previous,
    schema_version: previous['schema_version'] ?? (fields.provider ? 2 : 1),
    id,
    name: fields.name,
    description: fields.description,
    provider,
    capabilities: fields.capabilities ?? previous['capabilities'],
    model: fields.model,
    effort: fields.effort,
    template: fields.template || undefined,
    activation: mailbox ? 'mailbox' : fields.activation,
    allowed_targets: fields.allowedTargets,
    capability_profile: mailbox ? 'read-only' : fields.capabilityProfile,
    max_concurrent_runs: concurrent
  })
  return `---\n${header}---\n${fields.body}\n`
}

function changedProvider(current: AgentProfile | undefined, fields: InboxProfileFields) {
  return current !== undefined && fields.provider !== undefined && current.provider !== fields.provider
}
function automaticRoleChanged(current: AgentProfile, fields: InboxProfileFields) {
  return (
    current.activation !== 'addressed' ||
    current.body.trimEnd() !== fields.body.trimEnd() ||
    current.template !== fields.template ||
    current.model !== fields.model ||
    current.effort !== fields.effort
  )
}

function widerRights(current: AgentProfile | undefined, fields: InboxProfileFields) {
  if (changedProvider(current, fields)) return true
  const targets = current?.allowedTargets ?? ['human:owner']
  if (fields.allowedTargets.some((target) => !targets.includes(target))) return true
  if ((current?.provider ?? fields.provider) === 'mailbox') return false
  if (!coversCapability(current?.capabilityProfile ?? 'read-only', fields.capabilityProfile)) return true
  if (!current || fields.activation !== 'addressed') return false
  return automaticRoleChanged(current, fields)
}

function revisedProfile(command: InboxProfileWrite, root: AbsolutePath, id: string, old: string | undefined) {
  const fields = command.fields
  const document = old === undefined ? undefined : readDocument('profile', old)
  if (document && 'reason' in document) return { reason: 'invalid-fields' } as const
  const current = old === undefined ? undefined : sameProfile(old, id)
  if (changedProvider(current, fields) && current?.schemaVersion !== 2) return { reason: 'invalid-fields' } as const
  const content = markdownFor(fields, id, current?.maxConcurrentRuns ?? 1, document?.data)
  if (Buffer.byteLength(content) > limits.maxBytes) return { reason: 'too-large' } as const
  if (!sameProfile(content, id)) return { reason: 'invalid-fields' } as const
  const version = command.kind === 'edit' ? command.version : null
  const approval = widerRights(current, fields)
    ? createHash('sha256')
        .update(JSON.stringify([root, version, id, content]))
        .digest('hex')
    : undefined
  return { content, approval }
}

function profileAddress(command: InboxProfileWrite) {
  return command.id ?? inboxProfileId(command.fields.name)
}

export async function previewInboxProfile(
  files: InboxProfileFiles,
  root: AbsolutePath,
  input: unknown
): Promise<InboxProfilePreview> {
  const parsed = v.safeParse(profileWriteSchema, input)
  if (!parsed.success) return { reason: 'invalid-fields' }
  const command = parsed.output
  const id = profileAddress(command)
  const entry = agentProfileFile(id)
  if (!entry || command.fields.allowedTargets.includes('agent:' + id)) return { reason: 'invalid-fields' }
  let old: string | undefined
  if (command.kind === 'edit') {
    const opened = await readAgentProfile(files, root, id)
    if ('reason' in opened) return opened
    const read = await files.readText(root, entry, limits)
    if ('reason' in read) return read
    if (read.version !== command.version || opened.version !== command.version) return { reason: 'changed' }
    old = read.text
  }
  const next = revisedProfile(command, root, id, old)
  if (next.reason) return { reason: next.reason }
  return { ok: true, id, markdown: next.content, approval: next.approval }
}

export async function saveInboxProfile(
  files: InboxProfileFiles,
  root: AbsolutePath,
  input: unknown
): Promise<InboxProfileWriteResult> {
  const parsed = v.safeParse(profileWriteSchema, input)
  if (!parsed.success) return { reason: 'invalid-fields' }
  const command = parsed.output
  const fields = command.fields
  const id = profileAddress(command)
  const entry = agentProfileFile(id)
  if (!entry || fields.allowedTargets.includes(`agent:${id}`)) return { reason: 'invalid-fields' }
  if (Buffer.byteLength(markdownFor(fields, id, 1)) > limits.maxBytes) return { reason: 'too-large' }

  const folder = await profileFolder(files, root, command.kind === 'new')
  if (folder) return folder
  const kind = await files.kind(root, entry, { follow: false })
  if (typeof kind === 'string' && kind !== 'file') return { reason: kind === 'link' ? 'outside' : 'not-a-file' }
  if (typeof kind !== 'string' && kind.reason !== 'missing') return kind

  let refusal: 'too-large' | 'invalid-fields' | 'denied' | undefined
  const result = await files.update(
    root,
    entry,
    (old) => {
      const revision = revisedProfile(command, root, id, old)
      if ('reason' in revision) {
        refusal = revision.reason
        return undefined
      }
      if (revision.approval && revision.approval !== command.approval) {
        refusal = 'denied'
        return undefined
      }
      return revision.content
    },
    { ...limits, expect: command.kind === 'new' ? 'absent' : { version: command.version } }
  )
  if (refusal) return { reason: refusal }
  return 'reason' in result ? result : { ok: true, id }
}
