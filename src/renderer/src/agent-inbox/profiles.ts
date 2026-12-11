import * as v from 'valibot'
import { profileIdSchema, type AgentProfile, type InboxDiagnostic } from '../../../shared/agent-inbox/model'
import {
  inboxProfileEfforts,
  inboxProfileId,
  inboxProfileModels,
  type InboxProfileFields
} from '../../../shared/agent-inbox/profile-edit'
import { modelAliases, models } from '../../../shared/new-session'
import { FILE_REASONS, fileReasonText } from '../../../shared/file-problem'
import type { Messages } from '../../../shared/i18n'

const fileReason = v.picklist(FILE_REASONS)

export type ProfileDialog = { kind: 'list' } | { kind: 'new' } | { kind: 'edit'; id: string; version: string }

export function modelChoice(value: string | undefined): InboxProfileFields['model'] {
  return (
    inboxProfileModels.find((model) => model === value) ??
    models.find((model) => modelAliases[model].model === value) ??
    'default'
  )
}

export function editableProfile(profile?: AgentProfile, repairId?: string): InboxProfileFields {
  return {
    name: profile?.name ?? repairId ?? '',
    description: profile?.description ?? '',
    body: profile?.body ?? '',
    model: modelChoice(profile?.model),
    effort: inboxProfileEfforts.find((effort) => effort === profile?.effort) ?? 'default',
    template: profile?.template,
    activation: profile?.activation ?? (repairId ? 'disabled' : 'addressed'),
    capabilityProfile: profile?.capabilityProfile ?? 'read-only',
    allowedTargets: (profile?.allowedTargets ?? ['human:owner']).filter((target) => target !== `agent:${profile?.id}`)
  }
}

export function profileProblem(reason: InboxDiagnostic['reason'], texts: Messages): string {
  return v.is(fileReason, reason) ? fileReasonText(reason, texts.failures.file) : texts.inboxProfile.diagnostics[reason]
}

export function invalidProfileName(entry: string): string {
  return entry.slice(entry.lastIndexOf('/') + 1).replace(/\.md$/, '')
}

export function repairableProfile(diagnostic: InboxDiagnostic): string | undefined {
  const name = invalidProfileName(diagnostic.entry)
  return v.is(profileIdSchema, name) && diagnostic.reason !== 'outside' ? name : undefined
}

export function profileTargets(
  id: string | undefined,
  fields: InboxProfileFields,
  profiles: readonly AgentProfile[],
  owner: string
) {
  const choices = new Map<string, string>([['human:owner', owner]])
  for (const profile of profiles) choices.set(`agent:${profile.id}`, profile.name)
  for (const target of fields.allowedTargets) {
    if (!choices.has(target)) choices.set(target, target)
  }
  choices.delete(`agent:${id ?? inboxProfileId(fields.name)}`)
  return Array.from(choices, ([value, label]) => ({ value, label }))
}
