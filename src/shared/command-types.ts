import type { KeySpec } from './command-keys'
import type { Messages } from './i18n'

export interface Command<S> {
  title(m: Messages, state: S): string
  keys?: KeySpec
  /**
   * Wo die Taste gilt; nur für die Prüfung, dass keine zwei Befehle im selben Bereich eine Taste teilen
   * (`tests/unit/shared/commands.test.ts`). Ohne: Die Taste steht nur im Menü (etwa die eines Befehls aus „Gehe zu“ im ⋯-Menü).
   */
  scope?: string
  visible?(state: S): boolean
  enabled?(state: S): boolean
  reason?(m: Messages, state: S): string | undefined
  /** Titel gesperrt ohne Tooltip; sonst der Grund. */
  blockedTitle?(m: Messages, reason: string): string
  /** Der Abschnitt im Menü: Zwischen zwei Abschnitten steht ein Strich, nie zuoberst. */
  section?: string
  danger?: true
}

export type Group<Id extends string, S> = { readonly [id in Id]: Command<S> }
