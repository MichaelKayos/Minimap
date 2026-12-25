// Das Projekt-Kit nennt die Aktivierung eines Agenten mit eigenen Wörtern (geteilte-domaene/17); der Katalog der Inbox
// gehört zur Kern-Erweiterung, der Test des Projekt-Kits liest ihn daher nicht.
import { expect, it } from 'vitest'
import { inbox } from '@src/shared/i18n/de/inbox'
import { ACTIVATION_WORDS } from '@tests/unit/scripts/project-kit.testutil'

it('Aktivierung heißt im Projekt-Kit wie in der App', () => {
  expect(ACTIVATION_WORDS).toEqual(inbox.involvement)
})
