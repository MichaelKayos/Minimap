/**
 * Die Auswahl im Dialog „Neue Session“: Werte und Beschriftungen. Die Werte
 * gehen so an `claude` (Art C, .scratch/i18n/spec.md) und hängen nie an der
 * Sprache. Modelle tragen ihren Namen, Berechtigungen einen Namen und eine
 * Zeile Erklärung aus dem Katalog (U11).
 */
import type { Messages } from '../../shared/i18n'
import {
  efforts, models, permissionModes, type ClaudeDefaults, type Effort, type Model, type NewSessionChoices,
  type PermissionMode
} from '../../shared/new-session'

export interface Option<Value extends string> {
  /** `''` heißt „Standard“: kein Schalter. */
  value: Value | ''
  label: string
  /** Was die Wahl tut, eine Zeile. Nur bei Berechtigungen. */
  explanation?: string | undefined
  /** Nur bei `bypassPermissions`. */
  warning?: string | undefined
}

export interface NewSessionOptions {
  models: Option<Model>[]
  efforts: Option<Effort>[]
  permissionModes: Option<PermissionMode>[]
}

/** Eigennamen, in jeder Sprache gleich. */
const MODEL_NAMES: Record<Model, string> = { fable: 'Fable', opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku' }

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
      // „Standard – jetzt Opus“, nicht „Standard (opus)“ über „opus“ (U11).
      { value: '', label: text.standard(known ? nameOf(known) : standard) },
      ...values.map((value) => ({ value, label: nameOf(value) }))
    ]
  }
  const modeOf = (mode: PermissionMode) => text.permissionModes[mode]
  return {
    models: list(models, (model) => MODEL_NAMES[model], defaults.model),
    efforts: list(efforts, (effort) => effort, defaults.effort),
    permissionModes: list(permissionModes, (mode) => modeOf(mode).name, defaults.permissionMode).map((option) =>
      option.value === ''
        ? option
        : {
            ...option,
            explanation: modeOf(option.value).explanation,
            ...(option.value === 'bypassPermissions' ? { warning: text.bypassWarning } : {})
          }
    )
  }
}

/** Ob die gemerkte Wahl irgendwo vom Standard abweicht. */
export const differsFromStandard = (choices: NewSessionChoices): boolean =>
  !!(choices.folder || choices.model || choices.effort || choices.permissionMode)

/** Die gemerkte Wahl, blass auf der Karte „Neue Session“ (U10): „opus · plan · src/api“. */
export function choiceSummary(choices: NewSessionChoices): string {
  return [choices.model, choices.effort, choices.permissionMode, choices.folder].filter(Boolean).join(' · ')
}
