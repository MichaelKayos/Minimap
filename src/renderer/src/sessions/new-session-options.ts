/**
 * Die Auswahl im Dialog „Neue Session“: Werte und Beschriftungen. Die Werte
 * gehen so an `claude` (Art C, .scratch/app-rahmen/specs/i18n.md) und hängen nie an der
 * Sprache. Modelle tragen ihren Namen, Profile den Namen aus dem Katalog (U11, cli-aufrufe/31).
 */
import type { Messages } from '../../../shared/i18n'
import { AGENT_PROVIDER_IDS, DEFAULT_PROVIDER_ID, type AgentProviderId } from '../../../shared/agent-provider'
import { profileOfMode, startProfiles } from '../../../shared/cli-calls/start-profiles'
import type { ProfileId } from '../../../shared/cli-calls/types'
import { confirmsProfile } from './native-options'
import {
  efforts,
  modelAliases,
  models,
  type ClaudeDefaults,
  type Effort,
  type Model,
  type NewSessionChoices,
  type NewSessionRequest,
  type SessionModel
} from '../../../shared/new-session'

export interface Option<Value extends string> {
  /** `''` heißt „Standard“: kein Schalter. */
  value: Value | ''
  label: string
  /** Nur bei `full`. */
  warning?: string | undefined
}

export interface NewSessionOptions {
  models: Option<Model>[]
  geminiModels: Option<SessionModel>[]
  efforts: Option<Effort>[]
  /** Je Anbieter die Profile seines Wegs (`claude.terminal`, `antigravity.terminal`), statt der Wörter der CLIs (Q16). */
  profiles: Record<AgentProviderId, Option<ProfileId>[]>
}

/**
 * Der Name dessen, was ohne Profil nach Claudes Einstellungen gälte: das Profil zum Modus, sonst Claudes eigener
 * Name des Modus (`auto`, `dontAsk`), sonst das Wort.
 */
function standardMode(messages: Messages, mode: string | undefined): string | undefined {
  const profile = profileOfMode('claude', mode)
  if (profile) return messages.nativeOptions.profiles[profile]
  return namedMode(messages.sessionDialogs.newSession.permissionModes, mode) ?? mode
}

/** Der Name eines Modus aus einer Tabelle des Katalogs (`permissionModes`, `geminiModes`); fehlt er, `undefined`. */
export function namedMode(
  names: Readonly<Record<string, { readonly name: string }>>,
  mode: string | undefined
): string | undefined {
  return mode !== undefined && Object.hasOwn(names, mode) ? names[mode]?.name : undefined
}

export function newSessionOptions(messages: Messages, defaults: ClaudeDefaults): NewSessionOptions {
  const text = messages.sessionDialogs.newSession
  const list = <Value extends string>(
    values: readonly Value[],
    nameOf: (value: Value) => string,
    standard: string | undefined
  ): Option<Value>[] => {
    // Was die Einstellungen sagen, kann auch ein Wert sein, den der Dialog nicht kennt.
    const known = values.find((value) => value === standard)
    return [
      // „Standard (aktuell Opus)“, nicht „Standard (opus)“ über „opus“ (U11).
      { value: '', label: text.standard(known ? nameOf(known) : standard) },
      ...values.map((value) => ({ value, label: nameOf(value) }))
    ]
  }
  const profilesOf = (providerId: AgentProviderId): Option<ProfileId>[] => [
    {
      value: '',
      label: text.standard(providerId === 'claude' ? standardMode(messages, defaults.permissionMode) : undefined)
    },
    ...startProfiles(providerId).map((value) => ({
      value,
      label: messages.nativeOptions.profiles[value],
      ...(confirmsProfile(value) && { warning: text.bypassWarning })
    }))
  ]
  return {
    models: list(models, (model) => modelAliases[model].name, defaults.model),
    geminiModels: [{ value: '', label: text.standard(undefined) }],
    efforts: list(efforts, (effort) => effort, defaults.effort),
    profiles: Object.fromEntries(AGENT_PROVIDER_IDS.map((id) => [id, profilesOf(id)])) as NewSessionOptions['profiles']
  }
}

/** Ob die gemerkte Wahl irgendwo vom Standard abweicht. */
export const differsFromStandard = (choices: NewSessionChoices): boolean =>
  !!(
    choices.folder ||
    (choices.providerId && choices.providerId !== DEFAULT_PROVIDER_ID) ||
    choices.model ||
    choices.effort ||
    choices.profile
  )

/** Die gemerkte Wahl, blass auf der Karte „Neue Session“ (U10): „opus · read-only · src/api“. */
export function choiceSummary(choices: NewSessionChoices): string {
  const provider = choices.providerId && choices.providerId !== DEFAULT_PROVIDER_ID ? choices.providerId : undefined
  return [provider, choices.model, choices.effort, choices.profile, choices.folder].filter(Boolean).join(' · ')
}

/**
 * Ob ein Start im Terminal erst nach der Bestätigung an Ort und Stelle losgeht (cli-aufrufe/41, Q16): bei jedem Start
 * mit dem Profil `full`, bei Claude wie bei `agy -i`, gleich wohin eine Abweichung den Modus setzt (Q11). Entscheidet
 * an der Anfrage selbst, so gehen Frage und Start nie auseinander.
 */
export function confirmsStart(request: Pick<NewSessionRequest, 'profile'>): boolean {
  return !!request.profile && confirmsProfile(request.profile)
}

/** Der Name der Wahl, die bestätigt wird: das Profil `full` aus dem Katalog. */
export function confirmationLabel(messages: Messages): string {
  return messages.nativeOptions.profiles.full
}
