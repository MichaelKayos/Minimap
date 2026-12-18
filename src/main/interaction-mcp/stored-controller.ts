/**
 * Der Controller v1 im Hauptprozess (agent-driven-interactions/04,
 * architektur.md Schritt 4): das Buch aus 01 über dem Interaktionsspeicher aus
 * 06. Anlage, neue Fassung und Schließen schreibt `save`; eine bestätigte
 * Antwort aus dem App-Rahmen schreibt `commit` (Ereignis, Revision und
 * Zustellauftrag in einem Zug); nur `ackThrough` setzt über `acknowledge`
 * Aufträge auf „Zugestellt“. Ein Ergebnis von wait_for_response mit Ereignis
 * zählt nur als Zustellversuch.
 *
 * Umgesetzt ist genau eine Custom-Seite mit einer Auswahl für eine Entscheidung
 * (`custom-page.ts`); alles andere ist `unsupported` und fehlt in
 * get_capabilities. Die Ansicht (lokale Auswahl, Q33) geht mit jedem Stand in
 * den Speicher und überlebt einen Neustart.
 */
import { EMPTY_VIEW, type CheckpointView } from '../../shared/interactions/checkpoint'
import { readCustomPage } from '../../shared/interactions/custom-page'
import type { Interaction } from '../../shared/interactions/interaction'
import type { CapabilityScope } from '../../shared/interactions/mcp-results'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { InteractionStore, InteractionStoreReason } from '../ports/interaction-store'
import { createBookController, type BookKeeping } from './book-controller'

/** Was v1 umsetzt: eine Entscheidung als Custom-Seite, blockierend oder nicht blockierend. */
const V1_SCOPE: CapabilityScope = {
  purposes: ['decision'],
  modes: ['blocking', 'non-blocking'],
  levels: ['custom'],
  contentTypes: ['custom']
}

/** Ein Grund des Speichers als Grund des Vertrags: veraltet bleibt `conflict`, alles andere `unavailable`. */
const reasonOf = ({ reason }: { reason: InteractionStoreReason }): Refusal<'conflict' | 'unavailable'> =>
  reason === 'conflict' ? refuse('conflict') : refuse('unavailable')

/** Ein Grund, warum v1 eine Interaktion nicht umsetzt, mit dem Feld. */
function outOfScope(interaction: Interaction): Refusal | undefined {
  if (!V1_SCOPE.purposes.includes(interaction.purpose)) return refuse('unsupported', '/purpose')
  if (!V1_SCOPE.modes.includes(interaction.mode)) return refuse('unsupported', '/mode')
  if (!V1_SCOPE.levels.includes(interaction.level)) return refuse('unsupported', '/level')
  const page = readCustomPage(interaction.content, interaction.schema)
  return 'reason' in page ? page : undefined
}

/** Der Empfänger einer Antwort: der Principal in seiner Session. */
const recipientOf = (interaction: Interaction): string =>
  `${interaction.owner.principal}:${interaction.owner.sessionId}`

function storeKeeping(store: InteractionStore): BookKeeping {
  /** Die Ansicht je Interaktion (lokale Auswahl); jeder Schreibschritt nimmt sie mit, keiner setzt sie zurück. */
  const views = new Map<string, CheckpointView>()
  const viewOf = (id: string): CheckpointView => views.get(id) ?? EMPTY_VIEW
  return {
    scope: V1_SCOPE,
    refuses: outOfScope,
    restore(environmentId) {
      const loaded = store.load(environmentId)
      // Eine ganz unlesbare Datei gilt als leer: Erst das nächste Schreiben sichert sie und nennt den Verlust.
      if ('reason' in loaded) return loaded.reason === 'corrupt' ? [] : undefined
      for (const { interaction, view } of loaded.interactions) views.set(interaction.id, view)
      return loaded.interactions.map((restored) => restored.interaction)
    },
    save(before, after) {
      const base = before?.revision ?? 0
      const saved = store.save(after.owner.environmentId, { interaction: after, view: viewOf(after.id), base })
      return 'reason' in saved ? reasonOf(saved) : undefined
    },
    viewOf: (id) => views.get(id),
    keepView(interaction, view) {
      const write = { interaction, view, base: interaction.revision }
      const saved = store.save(interaction.owner.environmentId, write)
      if ('reason' in saved) return reasonOf(saved)
      views.set(interaction.id, view)
      return undefined
    },
    commit(before, { interaction, event }) {
      const view = viewOf(interaction.id)
      const write = { interaction, event, view, base: before.revision, recipient: recipientOf(interaction) }
      const committed = store.commit(interaction.owner.environmentId, write)
      return 'reason' in committed ? reasonOf(committed) : undefined
    },
    acknowledge(interaction, through) {
      const acked = store.acknowledge(interaction.owner.environmentId, interaction.id, through)
      return 'reason' in acked ? reasonOf(acked) : acked.interaction
    },
    offered(interaction, event) {
      // Nur Antworten und der Ablauf haben einen Auftrag; `closed` meldet der Speicher als `missing`.
      store.markAttempt(interaction.owner.environmentId, interaction.id, event.eventId)
    }
  }
}

type ControllerParts = Parameters<typeof createBookController>[0]

/** Der echte Controller über dem Speicher. */
export function createStoredController(parts: ControllerParts, store: InteractionStore) {
  return createBookController(parts, storeKeeping(store))
}

export type StoredController = ReturnType<typeof createStoredController>
