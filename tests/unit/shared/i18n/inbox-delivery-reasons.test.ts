import { expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'

// Die Zustellung der Inbox nennt einen Grund des Startdiensts als Wort (cli-aufrufe/08); der Katalog der Inbox gehört
// zur Kern-Erweiterung, der Test der Zustellung im Kern liest ihn daher nicht.
it('nennt flag-unknown in beiden Sprachen', () => {
  expect(messagesFor('de').inbox.delivery.reasons['flag-unknown']).toBe('Flag unbekannt')
  expect(messagesFor('en').inbox.delivery.reasons['flag-unknown']).toMatch(/\S/)
})
