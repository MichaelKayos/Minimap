/**
 * Die Auswahl im Dialog „Neue Session“: Werte und Beschriftungen. Die Werte
 * gehen so an `claude` (Art C, .scratch/i18n/spec.md) und hängen nie an der
 * Sprache; nur „Standard“ und der Hinweis bei `bypassPermissions` kommen aus
 * dem Katalog.
 */
import type { Messages } from '../../shared/i18n'
import {
  efforts, models, permissionModes, type ClaudeDefaults, type Effort, type Model, type PermissionMode
} from '../../shared/new-session'

export interface Option<Value extends string> {
  /** `''` heißt „Standard“: kein Schalter. */
  value: Value | ''
  label: string
  /** Nur bei `bypassPermissions`. */
  warning?: string | undefined
}

export interface NewSessionOptions {
  models: Option<Model>[]
  efforts: Option<Effort>[]
  permissionModes: Option<PermissionMode>[]
}

export function newSessionOptions(messages: Messages, defaults: ClaudeDefaults): NewSessionOptions {
  const text = messages.sessionDialogs.newSession
  const list = <Value extends string>(values: readonly Value[], standard: string | undefined): Option<Value>[] => [
    { value: '', label: text.standard(standard) },
    ...values.map((value) => ({ value, label: value }))
  ]
  return {
    models: list(models, defaults.model),
    efforts: list(efforts, defaults.effort),
    permissionModes: list(permissionModes, defaults.permissionMode).map((option) =>
      option.value === 'bypassPermissions' ? { ...option, warning: text.bypassWarning } : option
    )
  }
}
