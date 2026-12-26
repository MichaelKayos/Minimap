/**
 * Die Agenten eines Projekts als Fähigkeit `agent-profiles` (remote-control/81). Geschrieben und freigegeben wird mit
 * denselben Prüfungen wie am Rechner: Weitere Rechte und jede neue Fassung einer Rolle brauchen ein eigenes Ja.
 */
import {
  roleParts,
  type AgentRefusal,
  type AgentReview,
  type AgentTemplate,
  type RolePart
} from '../../../../shared/agent-editing'
import { editableProfile } from '../../../../shared/agent-inbox/profile-fields'
import { presetRights, profilePresets, type ProfilePreset } from '../../../../shared/agent-inbox/profile-presets'
import type { RoleBaseline, RoleDecision, RoleDifference } from '../../../../shared/agent-inbox/role-review'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import type { AbsolutePath } from '../../../../shared/brands'
import type { ImplOf } from '../../../../shared/capabilities'
import { processLanguage } from '../../../../shared/i18n/current'
import { inboxProfile as german } from '../../../../shared/i18n/de/inboxProfile'
import { inboxProfile as english } from '../../../../shared/i18n/en/inboxProfile'
import { previewInboxProfile, saveInboxProfile, type InboxAccess } from '../../../agent-inbox'
import { readAgentProfile } from '../../../agent-profiles'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import { openInbox, unavailable, type InboxSources } from './phone-root'

interface AgentParts extends InboxSources {
  files: EnvironmentFiles
  access: Pick<InboxAccess, 'roles'> | undefined
}

/** Welches Feld des Profils hinter jedem Teil einer Rolle steht; `template` vergleicht auch den Text der Vorlage. */
const fieldOf: Record<RolePart, keyof AgentProfile> = {
  name: 'name',
  description: 'description',
  prompt: 'body',
  provider: 'provider',
  model: 'model',
  effort: 'effort',
  activation: 'activation',
  rights: 'capabilityProfile',
  targets: 'allowedTargets',
  abilities: 'capabilities',
  template: 'template'
}

function changedParts(before: RoleBaseline, after: RoleBaseline): RolePart[] {
  const differs = (field: keyof AgentProfile) =>
    JSON.stringify(before.profile[field]) !== JSON.stringify(after.profile[field])
  return roleParts.filter(
    (part) => differs(fieldOf[part]) || (part === 'template' && before.template !== after.template)
  )
}

function reviewOf({ before, after, token }: RoleDifference): AgentReview {
  return {
    token,
    ...(before ? { changed: changedParts(before, after) } : { first: true as const, changed: [] }),
    ...(after.template && { template: after.template })
  }
}

/** Ein Postfach führt nichts aus; ohne frühere Fassung braucht es keine Freigabe. */
const waits = ({ before, after }: RoleDifference) => !!before || after.profile.provider !== 'mailbox'

function templates(): AgentTemplate[] {
  const { presets } = processLanguage() === 'de' ? german : english
  return Object.entries(profilePresets).map(([key, [, capability]]) => {
    const id = key as ProfilePreset
    const [name = '', body = ''] = presets[id]
    return { id, name, body, capabilities: [capability], capabilityProfile: presetRights(id) }
  })
}

const refusals: Partial<Record<string, AgentRefusal>> = {
  missing: 'missing',
  changed: 'changed',
  // Die Rechte wurden zwischen Prüfen und Schreiben weiter: noch einmal ansehen.
  denied: 'changed',
  exists: 'exists',
  'too-large': 'too-large',
  'invalid-fields': 'invalid',
  'invalid-frontmatter': 'invalid',
  'unsupported-version': 'invalid',
  'id-mismatch': 'invalid'
}
const refused = (reason: string) => ({ reason: refusals[reason] ?? unavailable.reason })

export function phoneAgents(parts: AgentParts): ImplOf<'agent-profiles', 'main'> {
  const { files, access, coordinator } = parts

  /** Die Rollen, deren heutige Fassung noch nicht freigegeben ist; `decision` gibt eine davon frei. */
  async function reviews(context: AbsolutePath, decision?: RoleDecision) {
    if (!access || !coordinator) return unavailable
    const report = await coordinator.run(context, ({ root, id }) =>
      access.roles.review(files, root, id, () => true, decision)
    )
    if ('reason' in report) return report.reason === 'changed' ? ({ reason: 'changed' } as const) : unavailable
    return { value: report.value.filter(waits) }
  }

  return {
    async list({ root: context }) {
      const inbox = await openInbox(parts, context)
      if (!inbox) return unavailable
      const { profiles, diagnostics } = inbox.snapshot
      const open = await reviews(context)
      const waiting = new Set('value' in open ? open.value.map(({ after }) => after.profile.id) : [])
      return {
        value: {
          inbox: inbox.id,
          agents: profiles.map(({ id, name, description, provider, activation, capabilityProfile }) => ({
            id,
            name,
            description: description ?? '',
            provider,
            activation,
            capabilityProfile,
            ...(waiting.has(id) && { unapproved: true as const })
          })),
          broken: diagnostics
            .filter(({ kind }) => kind === 'profile')
            .map(({ entry }) => entry.replace(/^.*[\\/]/, '')),
          templates: templates()
        }
      }
    },
    async read({ root: context, id }) {
      const inbox = await coordinator?.resolve(context)
      if (!inbox || 'reason' in inbox) return unavailable
      const read = await readAgentProfile(files, inbox.value.root, id)
      if ('reason' in read) return refused(read.reason)
      if (!read.profile) return { reason: 'invalid' }
      const open = await reviews(context)
      const review = 'value' in open ? open.value.find(({ after }) => after.profile.id === id) : undefined
      return {
        value: {
          version: read.version,
          fields: editableProfile(read.profile),
          ...(review && { review: reviewOf(review) })
        }
      }
    },
    async save({ root: context, write, confirmed }) {
      const root = await coordinator?.writable(context)
      if (!root) return unavailable
      const preview = await previewInboxProfile(files, root, write)
      if ('reason' in preview) return refused(preview.reason)
      const { approval } = preview
      if (approval && !confirmed) return { value: { confirm: true } }
      const saved = await saveInboxProfile(files, root, { ...write, approval })
      return 'reason' in saved ? refused(saved.reason) : { value: { id: saved.id } }
    },
    async approve({ root: context, id, token }) {
      const done = await reviews(context, { id, token, includeOpen: true })
      return 'value' in done ? { value: true } : done
    }
  }
}
