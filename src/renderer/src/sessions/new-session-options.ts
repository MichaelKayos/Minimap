/**
 * Die Auswahl im Dialog „Neue Session“: Werte und Beschriftungen. Die Werte
 * gehen so an `claude` (Art C, .scratch/app-rahmen/specs/i18n.md) und hängen nie an der
 * Sprache. Modelle tragen ihren Namen, Berechtigungen einen Namen und eine
 * Zeile Erklärung aus dem Katalog (U11).
 */
import type { Messages } from '../../../shared/i18n'
import { DEFAULT_PROVIDER_ID, GEMINI_MODES, type GeminiMode } from '../../../shared/agent-provider'
import {
  efforts,
  modelAliases,
  models,
  permissionModes,
  type ClaudeDefaults,
  type Effort,
  type Model,
  type NewSessionChoices,
  type PermissionMode,
  type SessionModel
} from '../../../shared/new-session'

export interface Option<Value extends string> {
  /** `''` heißt „Standard“: kein Schalter. */
  value: Value | ''
  label: string
  /** Was die Wahl tut, eine Zeile. Nur bei Berechtigungen und Gemini-Modi. */
  explanation?: string | undefined
  /** Nur bei `bypassPermissions`. */
  warning?: string | undefined
}

export interface NewSessionOptions {
  models: Option<Model>[]
  geminiModels: Option<SessionModel>[]
  efforts: Option<Effort>[]
  permissionModes: Option<PermissionMode>[]
  geminiModes: Option<GeminiMode>[]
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
  const modeOf = (mode: PermissionMode) => text.permissionModes[mode]
  const geminiModeOf = (mode: GeminiMode) => text.geminiModes[mode]
  return {
    models: list(models, (model) => modelAliases[model].name, defaults.model),
    geminiModels: [{ value: '', label: text.standard(undefined) }],
    efforts: list(efforts, (effort) => effort, defaults.effort),
    permissionModes: list(permissionModes, (mode) => modeOf(mode).name, defaults.permissionMode).map((option) =>
      option.value === ''
        ? option
        : {
            ...option,
            explanation: modeOf(option.value).explanation,
            ...(option.value === 'bypassPermissions' ? { warning: text.bypassWarning } : {})
          }
    ),
    geminiModes: [
      { value: '', label: text.standard(undefined) },
      ...GEMINI_MODES.map((mode) => ({
        value: mode,
        label: geminiModeOf(mode).name,
        explanation: geminiModeOf(mode).explanation
      }))
    ]
  }
}

/** Ob die gemerkte Wahl irgendwo vom Standard abweicht. */
export const differsFromStandard = (choices: NewSessionChoices): boolean =>
  !!(
    choices.folder ||
    (choices.providerId && choices.providerId !== DEFAULT_PROVIDER_ID) ||
    choices.model ||
    choices.effort ||
    choices.permissionMode ||
    choices.mode
  )

/** Die gemerkte Wahl, blass auf der Karte „Neue Session“ (U10): „opus · plan · src/api“. */
export function choiceSummary(choices: NewSessionChoices): string {
  const provider = choices.providerId && choices.providerId !== DEFAULT_PROVIDER_ID ? choices.providerId : undefined
  return [provider, choices.model, choices.mode, choices.effort, choices.permissionMode, choices.folder]
    .filter(Boolean)
    .join(' · ')
}
