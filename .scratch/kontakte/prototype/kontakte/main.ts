// Clickdummy kontakte/01: Kontaktliste und Kontaktkarte auf der Inbox-Seite, „Mein Profil“ in den Einstellungen,
// „Als Kontakt im Projekt anlegen“ und Kontakte im Chat. `npm run clickdummy -- kontakte/kontakte`, statisch
// `npm run clickdummy:build -- kontakte/kontakte`. Zustände und Randfälle in zustaende.ts, Hash-Links im README.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'
import { contract } from '@src/shared/contract'
import { contacts, inboxSnapshot } from './daten'
import { edgeCases, hint, states } from './zustaende'

await mountClickdummy({
  root: () => import('./Kontakte.vue'),
  // Die Inbox liest den Chat und die Agentenprofile über den Transport; die Kontakte selbst haben noch keinen
  // Vertrag (Ticket 02) und kommen im Rahmen aus daten.ts.
  data: (sample) => {
    sample.answer(contract.inbox.list, () => inboxSnapshot(contacts))
    sample.answer(contract.inbox.chatDraft, () => null)
    sample.answer(contract.inbox.saveChatDraft, () => ({ ok: true }))
    sample.answer(contract.inbox.updateView, () => true)
    sample.answer(contract.inbox.reviewThreads, () => ({ threads: [] }))
  },
  // Die Lastdaten (92 Kontakte) wählt der Rahmen selbst über `load` (zustaende.ts); die leere Funktion schaltet den
  // Schalter im Panel frei.
  loadData: () => {},
  states,
  edgeCases: {
    ...edgeCases,
    leer: { ...edgeCases['leer']!, data: (sample) => sample.answer(contract.inbox.list, () => inboxSnapshot([])) }
  },
  hint,
  host: 'darwin',
  language: 'de'
})
