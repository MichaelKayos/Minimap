/**
 * Die Agent Inbox in `npm run dev:web`, in der Werkbank und in den Komponententests (erweiterungen/08): eine leere
 * Inbox mit den Vorgaben der Zustellung und dem Gedächtnis der Ansicht; für die Tests nur die Antworten, ohne die
 * eine Komponente warten würde.
 */
import { contract } from '../../../src/shared/contract'
import { inboxExchange } from '../../../src/shared/contract/inbox-exchange'
import { defaultDeliverySettings } from '../../../src/shared/agent-inbox/delivery'
import { initialMemory } from '../../../src/shared/agent-inbox/view-memory'
import type { FakeTransport } from '../../support/fake-transport'
import type { PluginSample } from '../plugin-samples'

function sampleInbox({ answer }: FakeTransport): void {
  const { inbox } = contract
  inboxDefaults({ answer })
  answer(inbox.list, () => ({ revision: 1, baseline: 1, threads: [], profiles: [], diagnostics: [] }))
  answer(inbox.deliveries, () => ({
    revision: 1,
    deliveries: [],
    settings: defaultDeliverySettings,
    pausedThreads: [],
    authStatus: 'unknown',
    journalAvailable: false
  }))
}

function inboxDefaults({ answer }: Pick<FakeTransport, 'answer'>): void {
  const { inbox } = contract
  answer(inbox.deferrals, () => ({ revision: 0, entries: {} }))
  answer(inbox.questionFailures, () => ({}))
  answer(inbox.search, () => [])
  answer(inbox.viewMemory, initialMemory)
  answer(inbox.updateView, () => true)
  // Austausch ohne Vorlagen; jede Aktion ist nicht verfügbar. Ohne Antwort lehnte `run` im Abschnitt Allgemein ab.
  answer(inboxExchange.run, (command) =>
    command.kind === 'templates' ? { state: 'templates', items: [] } : { reason: 'unavailable' }
  )
}

/** Die Beispieldaten der Inbox, wenn sie in der Liste steht (erweiterungen/05). */
export const sample: PluginSample = { plugin: 'inbox', sample: sampleInbox, defaults: inboxDefaults }
