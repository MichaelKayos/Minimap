/** Ein Agentenprofil als Felder zum Bearbeiten, für den Rechner und das Handy (remote-control/81). */
import type { AgentProfile, ProfileProvider } from '../agent-profiles/model'
import { modelAliases, models } from '../new-session'
import { inboxCapabilities, inboxProfileEfforts, inboxProfileModels, type InboxProfileFields } from './profile-edit'

/** Das Modell aus der Auswahl für Claude Code; ein unbekanntes gilt als Standard. */
export function modelChoice(value: string | undefined): (typeof inboxProfileModels)[number] {
  return (
    inboxProfileModels.find((model) => model === value) ??
    models.find((model) => modelAliases[model].model === value) ??
    'default'
  )
}

/** Diese Anbieter nennen ihre Modelle selbst; für Claude Code steht die Auswahl in der App. */
export const namesOwnModels = (provider: ProfileProvider | undefined) =>
  provider === 'codex' || provider === 'gemini' || provider === 'ollama'

/** Die Rechte, die der Anbieter hat: Ollama kennt keine eigenen Regeln, darum kein `full` (agent-inbox/61). */
export const offeredCapabilities = (provider: ProfileProvider | undefined) =>
  inboxCapabilities.filter((capability) => provider !== 'ollama' || capability !== 'full')

/** Der Aufwand zur Wahl; ein lokales Modell denkt oder denkt nicht. */
export const offeredEfforts = (provider: ProfileProvider | undefined) =>
  inboxProfileEfforts.filter((effort) => provider !== 'ollama' || effort === 'default' || effort === 'high')

/** Ohne `profile` die Felder eines neuen Agenten; `repairId`: für eine Datei, die sich nicht lesen ließ. */
export function editableProfile(profile?: AgentProfile, repairId?: string): InboxProfileFields {
  if (!profile)
    return {
      provider: 'claude-code',
      capabilities: [],
      name: repairId ?? '',
      description: '',
      body: '',
      model: 'default',
      effort: 'default',
      activation: repairId ? 'disabled' : 'manual',
      capabilityProfile: 'read-only',
      allowedTargets: ['human:owner']
    }
  return {
    provider: profile.provider ?? 'claude-code',
    capabilities: profile.capabilities ?? [],
    name: profile.name,
    description: profile.description ?? '',
    body: profile.body ?? '',
    model: namesOwnModels(profile.provider) ? (profile.model ?? 'default') : modelChoice(profile.model),
    effort: inboxProfileEfforts.find((e) => e === profile.effort) ?? 'default',
    template: profile.template,
    activation: profile.activation,
    capabilityProfile: profile.capabilityProfile,
    allowedTargets: profile.allowedTargets.filter((target) => target !== 'agent:' + profile.id)
  }
}
