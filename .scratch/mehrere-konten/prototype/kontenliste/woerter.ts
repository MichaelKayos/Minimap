/**
 * Reine Logik der Kontenliste ohne DOM: das Wort des Kontozustands, die Kontingentfenster als Text und die Namen der
 * festen Zugänge. Beim Bau zieht sie nach `src/renderer/src/settings/accounts.ts` und bekommt einen `*.node.test.ts`.
 */
import { currentLocale } from '@src/renderer/src/composables/use-i18n'
import type { Messages } from '@src/shared/i18n'
import type { Account } from './daten'
import { find } from './daten'
import type { AccountTexts } from './texte'

const time = (at: number): string =>
  new Intl.DateTimeFormat(currentLocale(), { hour: '2-digit', minute: '2-digit' }).format(at)

/** Der Kontozustand als Wort; Ollama hat kein Konto und meldet nur, ob der Server antwortet. */
export function stateWord(words: AccountTexts, account: Account): string {
  if (account.fixed === 'ollama') return account.state === 'signed-in' ? words.reachable : words.states.unreachable
  const states = words.states
  switch (account.state) {
    case 'limited':
      return states.limited(time(account.limitUntil ?? Date.now()))
    case 'duplicate':
      return states.duplicate(find(account.sameAs ?? null)?.name ?? '')
    default:
      return states[account.state]
  }
}

/** „5 Stunden 42 % · Wöchentlich 18 %“, mit den Wörtern des Kontingentfensters aus dem Katalog. */
export function quotaText(t: Messages, account: Account): string {
  const panel = t.providerSettings.quotaPanel
  const percent = (used: number) =>
    new Intl.NumberFormat(currentLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(used / 100)
  const period = (minutes: number) =>
    minutes === 10080 ? panel.weekly : minutes % 60 ? panel.minutes(minutes) : panel.hours(minutes / 60)
  return account.windows.map((share) => `${period(share.minutes)} ${percent(share.used)}`).join(' · ')
}

/** Der Name in der Liste: Codex und Ollama heißen nach ihrem Zugang, Claude-Konten wie vergeben. */
export function accountName(words: AccountTexts, account: Account): string {
  if (account.fixed === 'codex-cli') return words.codexCli
  if (account.fixed === 'codex-chat') return words.codexChat
  if (account.fixed === 'ollama') return words.ollamaLocal
  return account.name
}
