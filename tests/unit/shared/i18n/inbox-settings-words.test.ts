import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'

/** Alle Texte eines Katalogteils, auch die Ergebnisse der Funktionen mit Beispielwerten. */
function texts(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (typeof value === 'function') return texts((value as (...args: unknown[]) => unknown)(2, 2, 2))
  if (value && typeof value === 'object') return Object.values(value).flatMap(texts)
  return []
}

describe('Texte der Inbox-Einstellungen sagen „Ordner“ statt „Umgebung“ (app-rahmen/87, Entscheidung 6)', () => {
  for (const language of ['de', 'en'] as const) {
    it(language, () => {
      const t = messagesFor(language)
      const parts = [
        t.inbox.view,
        t.inbox.delivery.settings,
        t.inboxAlerts,
        t.inboxBackground,
        t.inboxAccess,
        t.inboxDiagnosis,
        t.inboxExchange,
        t.inboxProfile.roles,
        t.settingsPage
      ]
      for (const text of parts.flatMap(texts)) expect(text).not.toMatch(/Umgebung|environment/i)
    })
  }
})
