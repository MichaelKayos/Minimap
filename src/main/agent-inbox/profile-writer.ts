import { stringify } from 'yaml'
import * as v from 'valibot'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { profileIdSchema, type AgentProfile } from '../../shared/agent-inbox/model'
import {
  inboxMetadataDir,
  inboxProfileDir,
  inboxProfileFile,
  inboxProfileId,
  profileWriteSchema,
  type InboxProfileFields,
  type InboxProfileOpenResult,
  type InboxProfileWriteResult
} from '../../shared/agent-inbox/profile-edit'
import type { EnvironmentFiles, Refused } from '../ports/environment-files'
import { readProfile } from './markdown'

type InboxProfileFiles = Pick<EnvironmentFiles, 'kind' | 'makeFolder' | 'readText' | 'update'>
const limits = { maxBytes: 65_536 }

async function profileFolder(
  files: InboxProfileFiles,
  root: AbsolutePath,
  create: boolean
): Promise<Refused | undefined> {
  for (const entry of [inboxMetadataDir, inboxProfileDir]) {
    const refused = await ensureProfileFolder(files, root, entry, create)
    if (refused) return refused
  }
}

async function ensureProfileFolder(
  files: InboxProfileFiles,
  root: AbsolutePath,
  entry: EntryPath,
  create: boolean
): Promise<Refused | undefined> {
  const kind = await files.kind(root, entry, { follow: false })
  if (kind === 'folder') return
  if (typeof kind === 'string') return { reason: kind === 'link' ? 'outside' : 'not-a-file' }
  if (!create || kind.reason !== 'missing') return kind
  const made = await files.makeFolder(root, entry)
  if (typeof made !== 'string') return made
  if (made === 'exists' && (await files.kind(root, entry, { follow: false })) !== 'folder') return { reason: 'outside' }
}

function sameProfile(text: string, id: string): AgentProfile | undefined {
  const profile = readProfile(text)
  return 'reason' in profile || profile.id !== id ? undefined : profile
}

function markdownFor(fields: InboxProfileFields, id: string, concurrent: number): string {
  const header = stringify({
    schema_version: 1,
    id,
    name: fields.name,
    description: fields.description,
    provider: 'claude-code',
    model: fields.model,
    effort: fields.effort,
    ...(fields.template ? { template: fields.template } : {}),
    activation: fields.activation,
    allowed_targets: fields.allowedTargets,
    capability_profile: fields.capabilityProfile,
    max_concurrent_runs: concurrent
  })
  return `---\n${header}---\n${fields.body}\n`
}

export async function readEditableInboxProfile(
  files: InboxProfileFiles,
  root: AbsolutePath,
  id: string
): Promise<InboxProfileOpenResult> {
  const entry = v.is(profileIdSchema, id) ? inboxProfileFile(id) : undefined
  if (!entry) return { reason: 'invalid-fields' }
  const folder = await profileFolder(files, root, false)
  if (folder) return folder
  const kind = await files.kind(root, entry, { follow: false })
  if (typeof kind !== 'string') return kind
  if (kind !== 'file') return { reason: kind === 'link' ? 'outside' : 'not-a-file' }

  const read = await files.readText(root, entry, limits)
  if ('reason' in read) return read
  const profile = sameProfile(read.text, id)
  return { ok: true, version: read.version, ...(profile ? { profile } : {}) }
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
  const id = command.kind === 'new' ? inboxProfileId(fields.name) : command.id
  const entry = inboxProfileFile(id)
  if (!entry || fields.allowedTargets.includes(`agent:${id}`)) return { reason: 'invalid-fields' }
  if (Buffer.byteLength(markdownFor(fields, id, 1)) > limits.maxBytes) return { reason: 'too-large' }

  const folder = await profileFolder(files, root, command.kind === 'new')
  if (folder) return folder
  const kind = await files.kind(root, entry, { follow: false })
  if (typeof kind === 'string' && kind !== 'file') return { reason: kind === 'link' ? 'outside' : 'not-a-file' }
  if (typeof kind !== 'string' && kind.reason !== 'missing') return kind

  let tooLarge = false
  const result = await files.update(
    root,
    entry,
    (old) => {
      const current = old === undefined ? undefined : sameProfile(old, id)
      const content = markdownFor(fields, id, current?.maxConcurrentRuns ?? 1)
      tooLarge = Buffer.byteLength(content) > limits.maxBytes
      return tooLarge ? undefined : content
    },
    { ...limits, expect: command.kind === 'new' ? 'absent' : { version: command.version } }
  )
  if (tooLarge) return { reason: 'too-large' }
  return 'reason' in result ? result : { ok: true, id }
}
