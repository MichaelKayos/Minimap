import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { accessGrantSchema, inboxTrust } from '../../shared/agent-inbox/access'
import type { RoleBaseline } from '../../shared/agent-inbox/role-review'
import type { GlobalTemplate } from '../../shared/agent-inbox/exchange'
import type { DeferralSnapshot } from '../../shared/agent-inbox/inbox-search'
import type { ChatDraft } from '../../shared/agent-inbox/chat-writes'
import type { initialMemory } from '../../shared/agent-inbox/view-memory'

const binding = v.pipe(v.string(), v.nonEmpty(), v.maxLength(256))
export const recordSchema = v.strictObject({
  connectionId: binding,
  principalId: v.optional(binding),
  registration: v.optional(v.strictObject({ key: binding, digest: binding })),
  grant: accessGrantSchema
})
export const storeSchema = v.strictObject({
  trust: v.picklist(inboxTrust),
  entries: v.array(recordSchema)
})

const digest = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const record = v.strictObject({ hash: digest, prior: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))) })
export const manifest = v.record(v.string(), record)
export type Owned = v.InferOutput<typeof record>

type State = v.InferOutput<typeof storeSchema>
type Memory = ReturnType<typeof initialMemory>
export interface InboxProfile {
  access(id: string): State | 'unavailable'
  saveAccess(id: string, value: State): boolean
  role(id: string, agent: string): RoleBaseline | undefined | 'unavailable'
  saveRole(id: string, agent: string, value: RoleBaseline): boolean
  setup(id: string): Record<string, Owned> | undefined
  saveSetup(id: string, value: Record<string, Owned>): boolean
  backup(token: string, source: { incoming: unknown; existing: unknown }): boolean
  templates(): GlobalTemplate[] | undefined
  saveTemplates(items: GlobalTemplate[]): boolean
  background(id: string): boolean | undefined
  setBackground(id: string, enabled: boolean): boolean
  view(root: AbsolutePath): Memory
  setView(root: AbsolutePath, value: Memory): boolean
  deferrals(root: AbsolutePath): DeferralSnapshot['entries']
  setDeferrals(root: AbsolutePath, entries: DeferralSnapshot['entries']): boolean
  hasDraft(root: AbsolutePath, id: string): boolean
  draft(root: AbsolutePath, id: string): ChatDraft | null
  saveDraft(root: AbsolutePath, id: string, draft: ChatDraft | null): boolean
}
