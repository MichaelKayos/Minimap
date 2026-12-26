import type { InboxProfileFields, InboxProfileWrite } from '../../../shared/agent-inbox/profile-edit'
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import { profilePresets, presetRights, type ProfilePreset } from '../../../shared/agent-inbox/profile-presets'
import { confirmsSave, type InboxProfileTexts } from './profiles'
import { editableProfile } from '../../../shared/agent-inbox/profile-fields'

const allRoles = Object.keys(profilePresets).filter((key): key is ProfilePreset => Object.hasOwn(profilePresets, key))
export const teams = {
  review: ['review', 'test'],
  development: ['architecture', 'implementation', 'review', 'test'],
  documentation: ['documentation', 'review'],
  custom: allRoles
} satisfies Record<string, ProfilePreset[]>

export type TeamName = keyof typeof teams
export interface Member {
  id: string
  fields: InboxProfileFields
  chosen: boolean
  existing?: AgentProfile
}

export function newTeam(team: TeamName, labels: InboxProfileTexts['presets'], profiles: AgentProfile[]): Member[] {
  const roles = teams[team]
  return roles.map((role, index) => {
    const [id] = profilePresets[role]
    const existing = profiles.find((profile) => profile.id === id)
    if (existing) return contact(existing)
    const [name, body] = labels[role]
    const next = roles[index + 1]
    const fields = editableProfile()
    fields.name = name ?? id
    fields.description = name ?? ''
    fields.body = body ?? ''
    fields.capabilities = [...profilePresets[role]]
    fields.capabilityProfile = presetRights(role)
    if (team !== 'custom' && next) fields.allowedTargets.push('agent:' + profilePresets[next][0])
    return { id, fields, chosen: team !== 'custom' }
  })
}

export function contact(profile: AgentProfile): Member {
  return { id: profile.id, fields: editableProfile(profile), existing: profile, chosen: true }
}

/** Rückwärts vom Menschen aus laufen. Auch ein abgeschlossener Kreis ist eine Sackgasse. */
export function deadEnds(rows: readonly { id: string; targets: string[] }[]) {
  const reachable = new Set(['human:owner'])
  const predecessors = new Map<string, string[]>()
  for (const row of rows)
    for (const target of row.targets) {
      const links = predecessors.get(target) ?? []
      links.push('agent:' + row.id)
      predecessors.set(target, links)
    }
  for (const target of reachable) {
    for (const sender of predecessors.get(target) ?? []) reachable.add(sender)
  }
  return new Set(rows.filter((row) => !reachable.has('agent:' + row.id)).map((row) => row.id))
}

export function contactsOf(row: Member, members: Member[]) {
  const omitted = new Set(members.filter((member) => !member.chosen).map((member) => 'agent:' + member.id))
  return row.fields.allowedTargets.filter((target) => target !== 'agent:' + row.id && !omitted.has(target))
}

export function changed(row: Member): boolean {
  if (!row.existing) return true
  const previous = row.existing.allowedTargets.filter((target) => target !== 'agent:' + row.id)
  return (
    previous.length !== row.fields.allowedTargets.length ||
    previous.some((target) => !row.fields.allowedTargets.includes(target))
  )
}

export function teamCommand(row: Member, members: Member[], version?: string): InboxProfileWrite {
  const fields = { ...row.fields, allowedTargets: contactsOf(row, members) }
  return version ? { kind: 'edit', id: row.id, version, fields } : { kind: 'new', id: row.id, fields }
}

/**
 * Ob „Übernehmen“ erst auf „Bestätigen“ wartet (cli-aufrufe/41, Q11, Q16): sobald einer der geprüften Schreibbefehle
 * ein Profil mit `full` speichert, auch wenn es `full` schon hatte und nur seine Kontakte ändert; wie im Profileditor.
 */
export const teamConfirmsSave = (prepared: readonly InboxProfileWrite[]): boolean =>
  prepared.some((command) => confirmsSave(command.fields))
