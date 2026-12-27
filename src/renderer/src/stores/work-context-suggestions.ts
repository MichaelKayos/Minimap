import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { WorkContext, WorkContextAccess } from '../../../shared/work-contexts/model'
import type { Contributions } from '../../../shared/work-contexts/suggestions'
import { combineDrafts, operationOf } from '../work-contexts/store-parts'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useWorkContextsStore } from './work-contexts'

/** Ausgang offen: Die Entscheidung kann geschrieben sein, die Antwort fehlt. Dann mit derselben ID. */
const UNCERTAIN: readonly string[] = ['storage', 'busy']

/** Was eine Entscheidung ergab: geschrieben, seit dem Vorschlag geändert oder gescheitert. */
type Outcome = 'done' | 'stale' | 'failed'
export type SuggestionChoice = 'accept' | 'reject' | 'combined'

/** Der zuletzt abgelehnte Vorschlag; er lässt sich zurückholen, bis etwas anderes entschieden wird. */
interface Rejected {
  context: string
  suggestion: string
  label: string
}

/**
 * Vorschläge der Agenten an Arbeitsständen (M15, Ticket 61; Clickdummy 06). Je Stand die offenen
 * Vorschläge und die Herkunft der heutigen Fassungen. Annehmen und Kombinieren gehen mit Vorgangs-ID
 * über den Bestand, der Basis, Zustand und Rechte erneut prüft; ein offener Ausgang wird mit derselben
 * ID wiederholt. Hat sich der Eintrag seit dem Vorschlag geändert (`stale`), bleibt nur Ablehnen oder
 * Kombinieren auf der heutigen Fassung.
 */
export const useWorkContextSuggestionsStore = defineStore('work-context-suggestions', () => {
  const contexts = useWorkContextsStore()
  const contributions = shallowRef<Record<string, Contributions>>({})
  const pending = ref<string[]>([])
  const stale = ref<string[]>([])
  const combining = shallowRef<Record<string, string>>({})
  const { startCombine, setCombine, endCombine } = combineDrafts(combining)
  const rejected = ref<Rejected | null>(null)
  /** Warum der Bestand eine Entscheidung zuletzt abwies, je Vorschlag: Grund der Prüfung oder des Bestands. */
  const refused = shallowRef<Record<string, string>>({})
  const operations = new Map<string, string>()

  async function load(id: string): Promise<void> {
    try {
      const reply = await api.workContexts.contributions({ id })
      if ('value' in reply) contributions.value = { ...contributions.value, [id]: reply.value }
    } catch {
      // Ohne Antwort bleibt der bisher gelesene Stand; das nächste Ereignis liest neu.
    }
  }

  async function run<R extends WorkContextAccess<unknown>>(
    suggestion: string,
    key: string,
    call: (operationId: string) => Promise<R>
  ): Promise<R | { reason: 'storage' }> {
    pending.value = [...pending.value, suggestion]
    const reply = await call(operationOf(operations, key)).catch(() => ({ reason: 'storage' as const }))
    pending.value = pending.value.filter((item) => item !== suggestion)
    if (!('reason' in reply) || !UNCERTAIN.includes(reply.reason)) operations.delete(key)
    return reply
  }

  /** Annehmen, kombiniert annehmen oder ablehnen; danach lesen Stand und Vorschläge neu. */
  async function decide(id: string, suggestion: string, choice: SuggestionChoice, label = ''): Promise<Outcome> {
    if (pending.value.includes(suggestion)) return 'failed'
    const base = contexts.current?.id === id ? contexts.current.revision : undefined
    const text = combining.value[suggestion]
    if (choice === 'combined' && (text === undefined || base === undefined)) return 'failed'
    const key = JSON.stringify([id, suggestion, choice, text, base])
    const reply = await run(suggestion, key, (operationId): Promise<WorkContextAccess<WorkContext | true>> => {
      if (choice === 'reject') return api.workContexts.rejectSuggestion({ id, suggestionId: suggestion })
      const combined = choice === 'combined' ? { combined: { text: text ?? '', base: base ?? 1 } } : {}
      return api.workContexts.acceptSuggestion({ id, suggestionId: suggestion, operationId, ...combined })
    })
    if ('reason' in reply && reply.reason === 'stale') {
      stale.value = [...new Set([...stale.value, suggestion])]
      await load(id)
      return 'stale'
    }
    if ('reason' in reply) {
      contexts.settle(reply)
      refused.value = { ...refused.value, [suggestion]: reply.reason === 'denied' ? reply.cause : reply.reason }
      return 'failed'
    }
    const { [suggestion]: _cleared, ...others } = refused.value
    refused.value = others
    if (reply.value !== true) contexts.show(reply.value)
    endCombine(suggestion)
    stale.value = stale.value.filter((item) => item !== suggestion)
    rejected.value = choice === 'reject' ? { context: id, suggestion, label } : null
    await load(id)
    return 'done'
  }

  /** Holt den zuletzt abgelehnten Vorschlag als offenen zurück. */
  async function undo(): Promise<Outcome> {
    const last = rejected.value
    if (!last) return 'failed'
    const reply = await run(last.suggestion, JSON.stringify(['reopen', last.suggestion]), () =>
      api.workContexts.reopenSuggestion({ id: last.context, suggestionId: last.suggestion })
    )
    if ('reason' in reply) {
      contexts.settle(reply)
      if (reply.reason !== 'stale') return 'failed'
    }
    rejected.value = null
    await load(last.context)
    return 'reason' in reply ? 'stale' : 'done'
  }

  /** Neue Vorschläge oder Revisionen aus anderen Fenstern und von Agenten: nur Geladenes neu lesen. */
  const follow = followOnce(() => [
    api.workContexts.onSuggestionsChanged(({ id }) => {
      if (contributions.value[id]) void load(id)
    }),
    api.workContexts.onChanged(({ id }) => {
      if (contributions.value[id]) void load(id)
    })
  ])

  return {
    contributions,
    pending,
    stale,
    combining,
    rejected,
    refused,
    load,
    decide,
    undo,
    startCombine,
    setCombine,
    endCombine,
    follow
  }
})
