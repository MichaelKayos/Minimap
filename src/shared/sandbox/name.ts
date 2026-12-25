import { localeOf } from '../i18n'
import { messages, processLanguage } from '../i18n/current'

/** „Sandbox · 22.12.2026 14:05“ in der Sprache des Prozesses, in der Zeitzone des Rechners. */
export function sandboxName(createdAt: number): string {
  const locale = localeOf[processLanguage()]
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(createdAt)
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(createdAt)
  return messages().sandbox.name(date, time)
}
