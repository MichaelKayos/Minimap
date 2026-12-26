/** Die Felder eines Agenten im Formular des Handys und was davon zum Rechner geht (remote-control/81). */
import type { AgentTemplate } from '../../../../shared/agent-editing'
import type { InboxProfileFields } from '../../../../shared/agent-inbox/profile-edit'
import {
  editableProfile,
  modelChoice,
  namesOwnModels,
  offeredCapabilities,
  offeredEfforts
} from '../../../../shared/agent-inbox/profile-fields'
import type { ProfileProvider } from '../../../../shared/agent-profiles/model'

/** `version` fehlt bei einem neuen Agenten; sonst speichert der Rechner nur über genau diese Fassung. */
export interface AgentDraft {
  fields: InboxProfileFields
  version?: string
  /** Die Vorlage, aus der ein neuer entstand; leer ohne. */
  template: string
}

export const newDraft = (): AgentDraft => ({ fields: editableProfile(), template: '' })

/** Eine Vorlage setzt alles, was eine Rolle ausmacht; ein eigener Name bleibt. */
export function withTemplate(fields: InboxProfileFields, template: AgentTemplate | undefined): InboxProfileFields {
  if (!template) return fields
  const { name, body, capabilities, capabilityProfile } = template
  return {
    ...fields,
    name: fields.name.trim() ? fields.name : name,
    description: name,
    body,
    capabilities,
    capabilityProfile
  }
}

/** Ein anderer Anbieter kennt weder dieses Modell noch jedes Recht und jeden Aufwand. */
export function withProvider(fields: InboxProfileFields, provider: ProfileProvider): InboxProfileFields {
  const rights = offeredCapabilities(provider)
  return {
    ...fields,
    provider,
    model: 'default',
    effort: offeredEfforts(provider).includes(fields.effort) ? fields.effort : 'default',
    capabilityProfile: rights.includes(fields.capabilityProfile) ? fields.capabilityProfile : 'workspace'
  }
}

/** Ein leeres Feld heißt: das Standardmodell des Anbieters. */
export const shownModel = ({ provider, model }: InboxProfileFields): string =>
  namesOwnModels(provider) ? (model === 'default' ? '' : model) : modelChoice(model)

export const listed = (text: string): string[] => [...new Set(text.split(/[,\s]+/).filter(Boolean))]

/** Was gespeichert wird. Ein Postfach führt nichts aus: Es liest nur, ist aus und hat keinen Prompt. */
export function savedFields(fields: InboxProfileFields): InboxProfileFields {
  const own = { ...fields, name: fields.name.trim(), model: fields.model.trim() || 'default' }
  return own.provider === 'mailbox' ? { ...own, activation: 'disabled', capabilityProfile: 'read-only', body: '' } : own
}

/** Schaltet einen Eintrag ein oder aus. */
export const toggled = (items: readonly string[], item: string): string[] =>
  items.includes(item) ? items.filter((one) => one !== item) : [...items, item]
