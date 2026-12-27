import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { HistoryItem } from '../../../shared/work-contexts/entries'
import type { WorkContext, WorkContextAccess, WorkContextRevision } from '../../../shared/work-contexts/model'
import { api } from '../app/api'
import {
  changedSince,
  currentOf,
  decisionChange,
  type Choice,
  type Conflict,
  type DecisionChange,
  type Seen
} from '../work-contexts/conflicts'
import { combineDrafts, operationOf } from '../work-contexts/store-parts'
import { useWorkContextsStore } from './work-contexts'

/** Ausgang offen: Die Entscheidung kann geschrieben sein, die Antwort fehlt. Dann mit derselben ID. */
const UNCERTAIN: readonly string[] = ['storage', 'busy']

/** Eine Entscheidung oder das Zurücknehmen einer Ablehnung, als Änderung über den normalen Weg. */
type Decision = DecisionChange | { base: number; changes: []; reopen: string[] }

/** Was eine Entscheidung ergab: geschrieben, neu zu vergleichen oder gescheitert. */
type Outcome = 'done' | 'stale' | 'failed'

interface Sources {
  /** Die Revision des Stands, zu der die Historie gelesen wurde. */
  revision: number
  history: HistoryItem[]
  bases: Record<number, WorkContextRevision>
}

/** Die zuletzt abgelehnte abweichende Fassung; sie lässt sich zurückholen, bis etwas anderes entschieden wird. */
interface Rejected {
  context: string
  conflict: string
  /** Wie der Eintrag in der Oberfläche heißt, als die Ablehnung geschah. */
  label: string
}

/**
 * Entscheidungen über konkurrierende Fassungen (M15, Ticket 55). Je Konflikt hält der Store, was
 * der Nutzer verglichen hat (`seen`): Ändert eine dritte Änderung die behaltene Fassung, ist neu zu
 * vergleichen, bevor eine Wahl gilt. Entschieden wird über den normalen Änderungsweg mit
 * Vorgangs-ID; ein offener Ausgang wird mit derselben ID wiederholt. Ein Kombinationsentwurf lebt
 * nur hier: Abbrechen verwirft ihn, beide Fassungen bleiben. Das Zurücknehmen einer Ablehnung gilt
 * für dieses Fenster bis zur nächsten Entscheidung.
 */
export const useWorkContextConflictsStore = defineStore('work-context-conflicts', () => {
  const contexts = useWorkContextsStore()
  const seen = shallowRef<Record<string, Seen>>({})
  /** Vom Bestand als veraltet abgewiesen, noch nicht neu verglichen. */
  const refused = ref<string[]>([])
  const combining = shallowRef<Record<string, string>>({})
  const { startCombine, setCombine, endCombine } = combineDrafts(combining)
  const rejected = ref<Rejected | null>(null)
  const sources = shallowRef<Record<string, Sources>>({})
  /** Gerade unterwegs: Konflikt-IDs, deren Entscheidung noch keine Antwort hat. */
  const pending = ref<string[]>([])
  const operations = new Map<string, string>()

  const isStale = (conflict: Conflict): boolean =>
    refused.value.includes(conflict.id) || changedSince(conflict, seen.value[conflict.id])

  function snapshot(context: WorkContext, conflict: Conflict) {
    seen.value = { ...seen.value, [conflict.id]: { revision: context.revision, current: currentOf(conflict) } }
    refused.value = refused.value.filter((id) => id !== conflict.id)
  }

  /** Merkt sich für neue Konflikte, was verglichen wird, und lädt Herkunft und Basis nach. */
  async function compare(context: WorkContext): Promise<void> {
    for (const conflict of context.conflicts) if (!seen.value[conflict.id]) snapshot(context, conflict)
    if (!context.conflicts.length) return
    const known = sources.value[context.id]
    const history =
      known?.revision === context.revision ? known.history : await read(api.workContexts.history({ id: context.id }))
    const bases: Record<number, WorkContextRevision> = { ...known?.bases }
    for (const base of new Set(context.conflicts.map((conflict) => conflict.base))) {
      const loaded = bases[base] ?? (await read(api.workContexts.revision({ id: context.id, revision: base })))
      if (loaded) bases[base] = loaded
    }
    sources.value = { ...sources.value, [context.id]: { revision: context.revision, history: history ?? [], bases } }
  }
  async function read<T>(reply: Promise<WorkContextAccess<T>>): Promise<T | undefined> {
    const answer = await reply.catch(() => ({ reason: 'storage' as const }))
    return 'value' in answer ? answer.value : undefined
  }

  /** Neu vergleichen: Ab jetzt gilt die heutige behaltene Fassung; ein Kombinationsentwurf bleibt. */
  function recompare(context: WorkContext, conflict: Conflict): void {
    snapshot(context, conflict)
    void compare(context)
  }

  /** Schickt eine Entscheidung; bei offenem Ausgang bleibt die Vorgangs-ID für die Wiederholung. */
  async function send(id: string, conflict: string, change: Decision): Promise<Outcome> {
    const key = JSON.stringify([id, change])
    pending.value = [...pending.value, conflict]
    const reply = await api.workContexts
      .update({ id, operationId: operationOf(operations, key), ...change })
      .catch(() => ({ reason: 'storage' as const }))
    pending.value = pending.value.filter((item) => item !== conflict)
    if ('reason' in reply && UNCERTAIN.includes(reply.reason)) {
      contexts.settle(reply)
      return 'failed'
    }
    operations.delete(key)
    if ('reason' in reply && reply.reason === 'stale') {
      refused.value = [...refused.value, conflict]
      await contexts.open(id)
      return 'stale'
    }
    return contexts.show(contexts.settle(reply)) ? 'done' : 'failed'
  }

  /** Entscheidet auf der verglichenen Revision; eine veraltete Wahl wird nie geschrieben. */
  async function decide(context: WorkContext, conflict: Conflict, choice: Choice, label = ''): Promise<Outcome> {
    if (pending.value.includes(conflict.id)) return 'failed'
    const compared = seen.value[conflict.id]
    if (!compared || isStale(conflict)) return 'stale'
    const change = decisionChange(conflict, choice, compared, combining.value[conflict.id])
    const outcome = await send(context.id, conflict.id, change)
    if (outcome !== 'done') return outcome
    endCombine(conflict.id)
    rejected.value = choice === 'keep' ? { context: context.id, conflict: conflict.id, label } : null
    return outcome
  }

  /** Holt die zuletzt abgelehnte Fassung als offenen Konflikt zurück. */
  async function undo(): Promise<Outcome> {
    const last = rejected.value
    const open = contexts.current
    if (!last || open?.id !== last.context) return 'failed'
    const base = open.revision
    const outcome = await send(last.context, last.conflict, { base, changes: [], reopen: [last.conflict] })
    if (outcome !== 'failed') rejected.value = null
    const reopened = contexts.current?.conflicts.find(({ id }) => id === last.conflict)
    if (outcome === 'done' && contexts.current && reopened) snapshot(contexts.current, reopened)
    return outcome
  }

  return {
    seen,
    combining,
    rejected,
    sources,
    pending,
    isStale,
    compare,
    recompare,
    decide,
    undo,
    startCombine,
    setCombine,
    endCombine
  }
})
