import * as v from 'valibot'
import { createHash } from 'node:crypto'
import { agentProfileSchema, type AgentProfile } from '../../shared/agent-profiles/model'
import {
  roleBaseline,
  roleDecision,
  type RoleBaseline,
  type RoleDecision,
  type RoleDifference,
  type RoleReport
} from '../../shared/agent-inbox/role-review'
import type { AbsolutePath } from '../../shared/brands'
import type { AppData, AppFile } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import { scanProfiles } from './scan'

const unavailable = { reason: 'unavailable' } as const
const changed = { reason: 'changed' } as const
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const file = (id: string): AppFile => `inbox-roles-${id}.json`

type TemplateOf = (root: AbsolutePath, id: string) => Promise<string | undefined>
function known(data: AppData, inboxId: string, id: string): { before?: RoleBaseline } | typeof unavailable {
  const record = data.readChecked(file(inboxId))
  if (!record.ok) return unavailable
  if (record.value === undefined) return {}
  const item = record.value['agent:' + id]
  if (item === undefined) return {}
  const parsed = v.safeParse(roleBaseline, item)
  if (!parsed.success || parsed.output.profile.id !== id) return unavailable
  const { profile, template, fingerprint } = parsed.output
  if (fingerprint !== digest([profile, template])) return unavailable
  return { before: parsed.output }
}

// Eine Änderung im Repository darf die freigegebene Rolle nicht selbst ersetzen.
// Auch gleichnamige Vorlagen können sich unabhängig vom Agentenprofil ändern.
export function createRoleAuthority(data: AppData, templateOf?: TemplateOf) {
  async function baseline(root: AbsolutePath, item: AgentProfile): Promise<RoleBaseline | undefined> {
    const profile = v.safeParse(agentProfileSchema, item)
    if (!profile.success) return
    const value = profile.output
    const template = value.template ? await templateOf?.(root, value.template) : undefined
    return { profile: value, template, fingerprint: digest([value, template]) }
  }

  async function allowed(inboxId: string, root: AbsolutePath, profile: AgentProfile) {
    const stored = known(data, inboxId, profile.id)
    if ('reason' in stored) return false
    if (!stored.before) return profile.provider === 'mailbox'
    return stored.before.fingerprint === (await baseline(root, profile))?.fingerprint
  }

  async function differences(files: EnvironmentFiles, root: AbsolutePath, inboxId: string): Promise<RoleReport> {
    const { scan } = await scanProfiles(files, root)
    if (!scan.result.complete) return unavailable
    const value: RoleDifference[] = []
    for (const profile of scan.result.profiles) {
      const stored = known(data, inboxId, profile.id)
      if ('reason' in stored) return unavailable
      const { before } = stored
      const after = await baseline(root, profile)
      if (!after) return unavailable
      if (before?.fingerprint === after.fingerprint) continue
      value.push({ before, after, token: digest([inboxId, before?.fingerprint, after.fingerprint]) })
    }
    return { value }
  }
  async function review(
    files: EnvironmentFiles,
    root: AbsolutePath,
    inboxId: string,
    live: () => boolean,
    decision?: RoleDecision
  ): Promise<RoleReport> {
    try {
      const result = await differences(files, root, inboxId)
      if (!live() || 'reason' in result) return unavailable
      if (!decision) return result
      if (!v.is(roleDecision, decision)) return changed
      const item = result.value.find(({ after, token }) => after.profile.id === decision.id && token === decision.token)
      if (!item) return changed
      data.setKey(file(inboxId), 'agent:' + decision.id, item.after)
      const check = known(data, inboxId, decision.id)
      if ('reason' in check || check.before?.fingerprint !== item.after.fingerprint) return unavailable
      return { value: result.value.filter((row) => row !== item) }
    } catch {
      return unavailable
    }
  }
  return { allowed, review }
}
