import * as v from 'valibot'
import { capabilityProfileSchema } from '../agent-provider'
import { childEntry, ROOT_ENTRY } from '../brands'
import { schemaOf } from '../contract/define'
import { FILE_REASONS, type Refused } from '../file-problem'
import { efforts, models } from '../new-session'
import { folderSlug } from '../workflow/new-markdown'
import { agentProfileSchema, profileIdSchema, type AgentProfile } from './model'

export const inboxMetadataDir = childEntry(ROOT_ENTRY, '.minimap')
export const inboxProfileDir = childEntry(inboxMetadataDir, 'agents')
export const inboxProfileFile = (id: string) => childEntry(inboxProfileDir, `${id}.md`)
export const inboxProfileModels = ['default', ...models] as const
export const inboxProfileEfforts = ['default', ...efforts] as const
export const inboxActivations = ['addressed', 'manual', 'disabled'] as const
export const inboxCapabilities = ['read-only', 'edit', 'full'] as const

/** Die ID wird einmal beim Anlegen aus dem Namen gebildet. */
export function inboxProfileId(name: string): string {
  return folderSlug(name, 100) || 'agent'
}

const profileFields = v.strictObject({
  name: agentProfileSchema.entries.name,
  description: v.pipe(v.string(), v.maxLength(1_000)),
  body: agentProfileSchema.entries.body,
  model: v.picklist(inboxProfileModels),
  effort: v.picklist(inboxProfileEfforts),
  template: v.optional(profileIdSchema),
  activation: v.picklist(inboxActivations),
  capabilityProfile: capabilityProfileSchema,
  allowedTargets: v.pipe(
    v.array(v.pipe(v.string(), v.maxLength(106), v.regex(/^(?:human|agent):[a-z0-9]+(?:-[a-z0-9]+)*$/))),
    v.maxLength(100),
    v.check((items) => items.length === new Set(items).size)
  )
})

const version = v.pipe(v.string(), v.nonEmpty(), v.maxLength(160))
export const profileOpenSchema = v.object({ id: profileIdSchema })
export const profileWriteSchema = v.variant('kind', [
  v.strictObject({ kind: v.literal('new'), fields: profileFields }),
  v.strictObject({ kind: v.literal('edit'), id: profileIdSchema, version, fields: profileFields })
])

const profileWriteReason = v.picklist([...FILE_REASONS, 'invalid-fields'])
const refusal = v.object({ reason: profileWriteReason })
type ProfileRefusal = Refused<v.InferOutput<typeof profileWriteReason>>
export type InboxProfileOpenResult = { ok: true; version: string; profile?: AgentProfile | undefined } | ProfileRefusal
export type InboxProfileWriteResult = { ok: true; id: string } | ProfileRefusal
export const profileOpenResultSchema = schemaOf<InboxProfileOpenResult>()(
  v.union([v.object({ ok: v.literal(true), version, profile: v.optional(agentProfileSchema) }), refusal])
)
export const profileWriteResultSchema = schemaOf<InboxProfileWriteResult>()(
  v.union([v.object({ ok: v.literal(true), id: profileIdSchema }), refusal])
)

export type InboxProfileFields = v.InferOutput<typeof profileFields>
export type InboxProfileWrite = v.InferOutput<typeof profileWriteSchema>
