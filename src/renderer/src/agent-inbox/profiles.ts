import * as v from 'valibot'
import { agentSymbols, type InboxMark } from '../../../shared/agent-inbox/view-memory'
import { type InboxDiagnostic } from '../../../shared/agent-inbox/model'
import { profileIdSchema, type AgentProfile, type ProfileProvider } from '../../../shared/agent-profiles/model'
import type { InboxGrant } from '../../../shared/agent-inbox/access'
import { presetRights, profilePresets, type ProfilePreset } from '../../../shared/agent-inbox/profile-presets'
import {
  inboxCapabilities,
  inboxProfileEfforts,
  inboxProfileId,
  inboxProfileModels,
  type InboxProfileFields,
  type InboxProfileWrite
} from '../../../shared/agent-inbox/profile-edit'
import { modelAliases, models } from '../../../shared/new-session'
import { FILE_REASONS, fileReasonText } from '../../../shared/file-problem'
import type { Messages } from '../../../shared/i18n'
import type { inboxProfile } from '../../../shared/i18n/de/inboxProfile'
import { isCloudModel } from '../sessions/ollama-cloud'
import { confirmsProfile } from '../sessions/native-options'

/** Die Texte der Profile; sie laden erst mit der Inbox (`use-inbox-profile-messages.ts`). */
export type InboxProfileTexts = typeof inboxProfile
type ProfileMessages = Messages & { inboxProfile: InboxProfileTexts }

const fileReason = v.picklist(FILE_REASONS)

export type ProfileDialog = { kind: 'list' } | { kind: 'new' } | { kind: 'edit'; id: string; version: string }

function modelChoice(value: string | undefined): (typeof inboxProfileModels)[number] {
  return (
    inboxProfileModels.find((model) => model === value) ??
    models.find((model) => modelAliases[model].model === value) ??
    'default'
  )
}

/** Der Name des Anbieters, wie ihn Profil, Verzeichnis und Zustelldetails zeigen. */
export function providerName(provider: ProfileProvider | undefined, t: Messages): string {
  if (provider === 'mailbox') return t.inboxProfile.external
  if (provider === 'codex' || provider === 'gemini' || provider === 'ollama') return t.providerSettings[provider]
  return t.inboxProfile.claude
}

/** Worin sich der Anbieter bei diesen Rechten von Claude Code unterscheidet (agent-inbox/17), als kurze Wörter. */
export function providerLimits(
  {
    provider,
    capabilityProfile,
    model
  }: Pick<InboxProfileFields, 'provider' | 'capabilityProfile'> & { model?: string | undefined },
  t: Messages
): string[] {
  const { cloud, codexLimits, noPdf, restarts, unmeasured } = t.inboxProfile
  // Was `agy` je Modus wirklich begrenzt, ist nicht gemessen (agent-inbox/60).
  if (provider === 'gemini') return [unmeasured]
  // Verlauf und gelesene Dateien verlassen den Rechner, anders als der Name „Ollama“ sagt.
  if (provider === 'ollama') return [...(model && isCloudModel(model) ? [cloud] : []), noPdf, restarts]
  if (provider !== 'codex') return []
  // Ohne Shell liest Codex nur mit Minimaps Ordnerwerkzeugen, und die kennen kein PDF.
  return capabilityProfile === 'full' ? [codexLimits.readsOutside, codexLimits.silentSandbox] : [noPdf]
}

/** Die Rechte, die der Anbieter hat: Ollama kennt keine eigenen Regeln, darum kein `full` (agent-inbox/61). */
export const offeredCapabilities = (provider: ProfileProvider | undefined) =>
  inboxCapabilities.filter((capability) => provider !== 'ollama' || capability !== 'full')

/** Der Aufwand zur Wahl; ein lokales Modell denkt oder denkt nicht. */
export const offeredEfforts = (provider: ProfileProvider | undefined) =>
  inboxProfileEfforts.filter((effort) => provider !== 'ollama' || effort === 'default' || effort === 'high')

const ownModels = (provider: ProfileProvider | undefined) =>
  provider === 'codex' || provider === 'gemini' || provider === 'ollama'

/** Das Modell als Wort; die übrigen Anbieter nennen ihre Modelle selbst. */
export function modelName({ provider, model }: Pick<AgentProfile, 'provider' | 'model'>, t: ProfileMessages): string {
  return ownModels(provider) && model && model !== 'default' ? model : t.inboxProfile.models[modelChoice(model)]
}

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
    model: ownModels(profile.provider) ? (profile.model ?? 'default') : modelChoice(profile.model),
    effort: inboxProfileEfforts.find((e) => e === profile.effort) ?? 'default',
    template: profile.template,
    activation: profile.activation,
    capabilityProfile: profile.capabilityProfile,
    allowedTargets: profile.allowedTargets.filter((target) => target !== 'agent:' + profile.id)
  }
}

export function profileProblem(reason: InboxDiagnostic['reason'], texts: ProfileMessages): string {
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

export function agentMark(id: string, mailbox: boolean): InboxMark {
  const sum = [...id].reduce((n, c) => n + c.charCodeAt(0), 0)
  return { symbol: mailbox ? '◆' : agentSymbols[sum % agentSymbols.length]!, accent: 'neutral' }
}
export function displayState(
  agent: AgentProfile,
  paused: boolean,
  busy: boolean,
  offline: boolean
): keyof InboxProfileTexts['availability'] {
  if (agent.provider === 'mailbox') return 'mailbox'
  if (agent.activation === 'disabled') return 'disabled'
  if (busy) return 'busy'
  if (paused) return 'paused'
  if (offline) return 'offline'
  return agent.activation === 'manual' ? 'manual' : 'available'
}

/** Felder für einen Agenten, den ein externes Postfach angefragt hat: aus, nur an den Menschen. */
export function requestedFields(requested: NonNullable<InboxGrant['requested']>): InboxProfileFields {
  return {
    ...editableProfile(),
    name: requested.name,
    provider: 'mailbox',
    activation: 'disabled',
    capabilities: requested.capabilities ?? [],
    allowedTargets: ['human:owner']
  }
}

/**
 * Die Felder nach „Weiter“ (infrastructure/27, aus `use-inbox-profile-editor.ts`): Eine Vorlage (`role`)
 * setzt Name (falls leer), Beschreibung, Anweisung, Fähigkeiten und Rechte; ein externes Postfach
 * bleibt aus, liest nur und hat keine Anweisung. Ohne Name und Vorlage geht es nicht weiter.
 */
export function preparedFields(
  fields: InboxProfileFields,
  role: ProfilePreset | '',
  presets: InboxProfileTexts['presets']
): InboxProfileFields | undefined {
  const name = fields.name.trim()
  if (!name && !role) return undefined
  let next = { ...fields }
  if (role) {
    const [label, prompt] = presets[role]
    next = {
      ...next,
      name: name || label || role,
      description: label ?? '',
      body: prompt ?? '',
      capabilities: [...profilePresets[role]],
      capabilityProfile: presetRights(role)
    }
  }
  if (next.provider === 'mailbox') next = { ...next, activation: 'disabled', capabilityProfile: 'read-only', body: '' }
  return next
}

/**
 * Was „Speichern“ oder die Vorschau an den Hauptprozess gibt: anlegen oder ändern mit Kopien der
 * Felder, für ein angefragtes Postfach unter dessen Kennung (`requestedActor` ohne `agent:`).
 * Nichts in der Liste oder ohne Namen.
 */
export function profileCommand(
  dialog: ProfileDialog,
  fields: InboxProfileFields,
  requestedActor: string | undefined
): InboxProfileWrite | undefined {
  if (dialog.kind === 'list' || !fields.name.trim()) return undefined
  return { ...dialog, ...(requestedActor ? { id: requestedActor.slice(6) } : {}), fields: { ...fields } }
}

/**
 * Ob „Speichern“ erst nach der Bestätigung an Ort und Stelle schreibt (cli-aufrufe/41, Q16): bei jedem Speichern mit
 * `full`, auch wenn das Profil es schon hatte. Ein Postfach fragt nicht, es bleibt immer `read-only`.
 */
export function confirmsSave(fields: InboxProfileFields): boolean {
  return fields.provider !== 'mailbox' && confirmsProfile(fields.capabilityProfile)
}
