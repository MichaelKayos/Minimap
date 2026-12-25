/**
 * Reine Logik der Kontenliste (mehrere-konten/06, Entwurf aus mehrere-konten/05): das Wort des Kontozustands, die
 * Kontingentfenster als Text, der vorgeschlagene Ordner und an welches Feld ein Grund gehört.
 */
import type { AccountReason, AccountState, AccountView } from '../../../shared/accounts/account'
import type { LoginAction, LoginOptions } from '../../../shared/accounts/login'
import type { Messages } from '../../../shared/i18n'
import type { QuotaWindow } from '../../../shared/provider-quota'
import type { accounts as contract } from '../../../shared/contract/accounts'
import type { OutputOf } from '../../../shared/contract/define'
import { limitWord } from '../util/limit-word'

type Words = Messages['accounts']
type QuotaWords = Messages['providerSettings']['quotaPanel']

/** Der Kontozustand als Wort; leer, solange ihn niemand gelesen hat. */
export function stateWord(words: Words, state: AccountState | undefined, now = Date.now()): string {
  const states = words.states
  switch (state?.kind) {
    case undefined:
      return ''
    case 'limited':
      return limitWord(state, now)
    case 'duplicate':
      return states.duplicate(state.name)
    case 'signed-in':
    case 'signed-out':
    case 'unreachable':
      return states[state.kind]
  }
}

/**
 * Ob ein Start das Konto nehmen kann (mehrere-konten/08, Q18): `sign-in` erst nach dem Anmelden. Ohne gelesenen Zustand
 * ist es bereit, denn eine ausbleibende Antwort der CLI hält keinen Start auf (D14).
 */
export function accountReadiness({ startable, state }: AccountView): 'ready' | 'sign-in' | 'blocked' {
  if (!startable) return 'blocked'
  if (!state || state.kind === 'signed-in') return 'ready'
  return state.kind === 'signed-out' ? 'sign-in' : 'blocked'
}

/** „Wöchentlich“, „5 Stunden“ oder „90 min“. */
export function quotaPeriod(words: QuotaWords, minutes: number): string {
  if (minutes === 10080) return words.weekly
  return minutes % 60 ? words.minutes(minutes) : words.hours(minutes / 60)
}

/** „5 Stunden 42 % · Wöchentlich 18 %“; ein Fenster einer Modellgruppe nennt sie davor. */
export function quotaText(words: QuotaWords, windows: readonly QuotaWindow[], locale: string): string {
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
  return windows
    .map(({ group, minutes, used }) =>
      [group, quotaPeriod(words, minutes), percent.format(used / 100)].filter(Boolean).join(' ')
    )
    .join(' · ')
}

/** Der vorgeschlagene Ordner eines neuen Kontos (Q2); leer, solange der Name keinen hergibt. */
export function suggestedFolder(name: string): string {
  const slug = name
    .trim()
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  return slug && `~/.claude-${slug}`
}

const FIELDS: Partial<Record<AccountReason, 'name' | 'folder'>> = {
  'invalid-name': 'name',
  'duplicate-name': 'name',
  'folder-not-absolute': 'folder',
  'folder-missing': 'folder',
  'not-a-folder': 'folder',
  'folder-failed': 'folder',
  'duplicate-folder': 'folder'
}

/** Das Feld, an dem der Grund steht; die übrigen gelten für das ganze Formular. */
export const fieldOf = (reason: AccountReason): 'name' | 'folder' | 'form' => FIELDS[reason] ?? 'form'

/** Wie das An- oder Abmelden endete, oder warum kein Befehl startete. */
export type LoginOutcome = OutputOf<typeof contract.login>

/**
 * Was die Zeile eines Kontos anbietet (mehrere-konten/07): abgemeldet das Anmelden, sonst das Abmelden, auch für ein
 * doppeltes Konto, denn so wird sein Ordner für ein anderes frei. Ohne gelesenen Zustand oder Ordner nichts.
 */
export function loginActionOf(state: AccountState | undefined): LoginAction | undefined {
  if (state?.kind === 'signed-out') return 'sign-in'
  return state && state.kind !== 'unreachable' ? 'sign-out' : undefined
}

/** Warum der Knopf gesperrt ist (D11); leer, solange die Hilfe der CLI nicht gelesen ist oder sie den Befehl hat. */
export function loginBlocked(
  words: Words,
  action: LoginAction | undefined,
  options: LoginOptions | Extract<LoginOutcome, { reason: unknown }> | undefined
): string {
  if (!action || !options) return ''
  if ('reason' in options) return words.loginReasons[options.reason]
  return (action === 'sign-in' ? options.methods.length > 0 : options.signOut) ? '' : words.loginReasons['not-offered']
}

/** Warum das An- oder Abmelden nicht gelang. */
export function loginProblem(words: Words, name: string, action: LoginAction, outcome: LoginOutcome): string {
  if (!('reason' in outcome)) return words.loginFailed[action]
  return outcome.running ? words.running(name, outcome.running) : words.loginReasons[outcome.reason]
}
