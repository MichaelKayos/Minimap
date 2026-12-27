/**
 * Der Controller v1 im Hauptprozess (agent-driven-interactions/04,
 * architektur.md Schritt 4): das Buch aus 01 über dem Interaktionsspeicher aus
 * 06. Anlage, neue Fassung und Schließen schreibt `save`; eine bestätigte
 * Antwort aus dem App-Rahmen schreibt `commit` (Ereignis, Revision und
 * Zustellauftrag in einem Zug); nur `ackThrough` setzt über `acknowledge`
 * Aufträge auf „Zugestellt“. Ein Ergebnis von wait_for_response mit Ereignis
 * zählt nur als Zustellversuch.
 *
 * Umgesetzt ist eine Entscheidung als Custom-Seite mit einer Auswahl
 * (`custom-page.ts`) oder als registrierter Kurztyp; alles andere ist
 * `unsupported` und fehlt in get_capabilities. Die Ansicht (lokale Auswahl, Q33) geht mit jedem Stand in
 * den Speicher und überlebt einen Neustart.
 */
import { carryView } from '../../shared/interactions/draft-carry'
import { EMPTY_VIEW, type CheckpointView } from '../../shared/interactions/checkpoint'
import { readCustomPage } from '../../shared/interactions/custom-page'
import { quickSchemaProblem } from '../../shared/interactions/quick/read'
import type { Interaction } from '../../shared/interactions/interaction'
import { defaultPurpose } from '../../shared/interactions/purposes'
import { CONTENT_TYPES, type CapabilityScope } from '../../shared/interactions/mcp-results'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { InteractionStore, InteractionStoreReason } from '../ports/interaction-store'
import { createBookController } from './book-controller'
import type { BookKeeping } from './book-keeping'

/**
 * Was v1 umsetzt: eine Entscheidung als Custom-Seite im Gast, als Compose-Baum
 * (Ticket 11) oder als Kurztyp
 * (`quick/index.ts`, agent-driven-interactions/42), dessen Baustein im
 * App-Rahmen rendert (Q89, Ticket 11), blockierend, nicht blockierend oder informierend; dazu Quiz (`quiz`,
 * Ticket 28) und Bericht (`report`, Ticket 30; `architecture`, Ticket 50) mit eigenem Zweck, nur informierend
 * (`framingProblem`).
 * Jeder registrierte Kurztyp braucht seinen Baustein (`frame` im Verzeichnis
 * und eine Zeile in den Bausteinen der Oberfläche); ein Test hält das fest.
 */
const V1_SCOPE: CapabilityScope = {
  purposes: ['decision', 'quiz', 'report'],
  modes: ['blocking', 'non-blocking', 'informational'],
  levels: ['quick', 'compose', 'custom'],
  contentTypes: CONTENT_TYPES
}

/** Ein Grund des Speichers als Grund des Vertrags: veraltet bleibt `conflict`, alles andere `unavailable`. */
const reasonOf = ({ reason }: { reason: InteractionStoreReason }): Refusal<'conflict' | 'unavailable'> =>
  reason === 'conflict' ? refuse('conflict') : refuse('unavailable')

/**
 * Zweck und Modus, eine Regel für alle Typen: Ein Inhaltstyp mit eigenem Zweck (`purposes.ts`: `quiz` ist ein Quiz,
 * `report` und `architecture` sind Berichte) gilt nur mit diesem Zweck und informierend, denn Lesen, Üben und
 * Betrachten brauchen keine Antwort (Tickets 28, 30, 50). Jeder andere Typ ist eine Entscheidung und folgt dem Umfang
 * bei Modus und Zweck; Quiz oder Bericht wird er nicht.
 */
function framingProblem(scope: CapabilityScope, { content, purpose, mode }: Interaction): Refusal | undefined {
  const own = defaultPurpose(content.type)
  if (own !== 'decision') {
    if (purpose !== own) return refuse('unsupported', '/purpose')
    return mode === 'informational' ? undefined : refuse('unsupported', '/mode')
  }
  // Quiz und Bericht haben ihren eigenen Inhaltstyp (quiz, Ticket 28; report, Ticket 30; architecture, Ticket 50):
  // Eine Frage anderen Typs mit diesem Zweck wäre eine wartende Seite, die kein Zähler zeigt und die keinen
  // Lösungsschlüssel trägt.
  if (purpose !== 'decision' || !scope.purposes.includes(purpose)) return refuse('unsupported', '/purpose')
  if (!scope.modes.includes(mode)) return refuse('unsupported', '/mode')
  return undefined
}

/** Ein Grund, warum der Controller eine Interaktion nicht umsetzt, mit dem Feld. */
function outOfScope(scope: CapabilityScope, interaction: Interaction): Refusal | undefined {
  // Ein Typ ohne Handler ist `unsupported`, bevor Zweck oder Stufe zählen.
  if (!scope.contentTypes.includes(interaction.content.type)) return refuse('unsupported', '/content/type')
  const framing = framingProblem(scope, interaction)
  if (framing) return framing
  if (!scope.levels.includes(interaction.level)) return refuse('unsupported', '/level')
  // Ein Kurztyp ist schon beim Lesen in Form und Fachregeln geprüft (`readContent`); ein eigenes Nutzschema
  // muss jede Antwort seines Bausteins annehmen, sonst bliebe die Seite unbeantwortbar (wie bei Custom).
  if (interaction.content.type !== 'custom')
    return interaction.schema && quickSchemaProblem(interaction.content, interaction.schema)
  const page = readCustomPage(interaction.content, interaction.schema)
  return 'reason' in page ? page : undefined
}

/** Der Empfänger einer Antwort: der Principal in seiner Session. */
const recipientOf = (interaction: Interaction): string =>
  `${interaction.owner.principal}:${interaction.owner.sessionId}`

/**
 * Wann der Stand einer Interaktion zuletzt gespeichert wurde, in ms (Zeitfilter der Liste, agent-driven-interactions/07):
 * nach einem Neustart aus dem Speicher (`savedAt`), danach mit jedem gelungenen Schreibschritt.
 */
type Touched = Map<string, number>

function storeKeeping(
  store: InteractionStore,
  scope: CapabilityScope,
  touched: Touched,
  now: () => number
): BookKeeping {
  /** Die Ansicht je Interaktion (lokale Auswahl); jeder Schreibschritt nimmt sie mit, keiner setzt sie zurück. */
  const views = new Map<string, CheckpointView>()
  const viewOf = (id: string): CheckpointView => views.get(id) ?? EMPTY_VIEW
  /** Merkt die Zeit eines gelungenen Schreibschritts und gibt sein Ergebnis weiter. */
  const touch = (id: string, refused: Refusal | undefined): Refusal | undefined => {
    if (!refused) touched.set(id, now())
    return refused
  }
  return {
    scope,
    refuses: (interaction) => outOfScope(scope, interaction),
    restore(environmentId) {
      const loaded = store.load(environmentId)
      // Eine ganz unlesbare Datei gilt als leer: Erst das nächste Schreiben sichert sie und nennt den Verlust.
      if ('reason' in loaded) return loaded.reason === 'corrupt' ? [] : undefined
      for (const { interaction, view, savedAt } of loaded.interactions) {
        views.set(interaction.id, view)
        if (!touched.has(interaction.id)) touched.set(interaction.id, savedAt)
      }
      return loaded.interactions.map((restored) => restored.interaction)
    },
    save(before, after) {
      const base = before?.revision ?? 0
      // Eine neue Fassung trägt Entwurf und Leseposition weiter (Ticket 17); gemerkt erst, wenn der Speicher sie hat.
      const view =
        before && before.version !== after.version ? carryView(before, after, viewOf(after.id)) : viewOf(after.id)
      const saved = store.save(after.owner.environmentId, { interaction: after, view, base })
      if (!('reason' in saved)) views.set(after.id, view)
      return touch(after.id, 'reason' in saved ? reasonOf(saved) : undefined)
    },
    versions(interaction) {
      const versions = store.versions(interaction.owner.environmentId, interaction.id)
      return 'reason' in versions ? undefined : versions
    },
    viewOf: (id) => views.get(id),
    keepView(interaction, view) {
      const write = { interaction, view, base: interaction.revision }
      const saved = store.save(interaction.owner.environmentId, write)
      if ('reason' in saved) return reasonOf(saved)
      views.set(interaction.id, view)
      return touch(interaction.id, undefined)
    },
    commit(before, { interaction, event }) {
      const view = viewOf(interaction.id)
      const write = { interaction, event, view, base: before.revision, recipient: recipientOf(interaction) }
      const committed = store.commit(interaction.owner.environmentId, write)
      return touch(interaction.id, 'reason' in committed ? reasonOf(committed) : undefined)
    },
    acknowledge(interaction, through) {
      const acked = store.acknowledge(interaction.owner.environmentId, interaction.id, through)
      return 'reason' in acked ? reasonOf(acked) : acked.interaction
    },
    pending(environmentId) {
      const pending = store.pending(environmentId)
      return 'reason' in pending ? undefined : pending.map(({ job }) => job)
    },
    offered(interaction, event) {
      // Nur Antworten und der Ablauf haben einen Auftrag; `closed` meldet der Speicher als `missing`.
      store.markAttempt(interaction.owner.environmentId, interaction.id, event.eventId)
    }
  }
}

type ControllerParts = Parameters<typeof createBookController>[0]

/**
 * Der echte Controller über dem Speicher, mit der Zeit der letzten gespeicherten Änderung je Interaktion
 * (`changedAt`, Ticket 07). `scope` weitet den Umfang nur für
 * Tests (etwa alle drei Warteweisen, agent-driven-interactions/08); die App nimmt v1.
 */
export function createStoredController(parts: ControllerParts, store: InteractionStore, scope = V1_SCOPE) {
  const touched: Touched = new Map()
  const controller = createBookController(parts, storeKeeping(store, scope, touched, parts.now))
  return Object.assign(controller, { changedAt: (id: string): number | undefined => touched.get(id) })
}

export type StoredController = ReturnType<typeof createStoredController>
