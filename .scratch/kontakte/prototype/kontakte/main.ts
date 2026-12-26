// Clickdummy kontakte/01: Kontaktliste und Kontaktkarte auf der Inbox-Seite, „Mein Profil“ in den Einstellungen,
// „Als Kontakt im Projekt anlegen“ und Kontakte im Chat. `npm run clickdummy -- kontakte/kontakte`, statisch
// `npm run clickdummy:build -- kontakte/kontakte`. Zustände und Randfälle in zustaende.ts, Hash-Links im README.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { watch } from 'vue'
import { mountClickdummy, useClickdummy } from '@clickdummy/kit'
import { contract } from '@src/shared/contract'
import { contacts, inboxSnapshot } from './daten'
import { ANSWERED } from './zustaende'
import { edgeCases, hint, states } from './zustaende'

// Ob Mara im Chat geantwortet hat, hängt am Zustand; er wechselt ohne Neuladen, darum schickt der Rahmen bei jedem
// Wechsel einen neuen Stand mit höherer Revision (wie `inbox.changed` der App).
const answered = () => useClickdummy().state.value === ANSWERED
let revision = 2

const { sample, workbench } = await mountClickdummy({
  root: () => import('./Kontakte.vue'),
  // Die Inbox liest den Chat und die Agentenprofile über den Transport; die Kontakte selbst haben noch keinen
  // Vertrag (Ticket 02) und kommen im Rahmen aus daten.ts.
  data: (sample) => {
    sample.answer(contract.inbox.list, () => inboxSnapshot(contacts, { answered: answered(), revision }))
    sample.answer(contract.inbox.chatDraft, () => null)
    sample.answer(contract.inbox.saveChatDraft, () => ({ ok: true }))
    sample.answer(contract.inbox.updateView, () => true)
    sample.answer(contract.inbox.reviewThreads, () => ({ threads: [] }))
  },
  // Die Lastdaten (93 Kontakte) wählt der Rahmen selbst über `load` (zustaende.ts); die leere Funktion schaltet den
  // Schalter im Panel frei.
  loadData: () => {},
  states,
  edgeCases: {
    ...edgeCases,
    leer: { ...edgeCases['leer']!, data: (sample) => sample.answer(contract.inbox.list, () => inboxSnapshot([], { revision })) }
  },
  hint,
  host: 'darwin',
  language: 'de'
})

watch(workbench.state, () => {
  const entries = workbench.edgeCases.includes('leer') ? [] : contacts
  sample.emit(contract.inbox.changed, inboxSnapshot(entries, { answered: answered(), revision: ++revision }))
})
