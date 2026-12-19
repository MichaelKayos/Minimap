import { computed, watch, type ComputedRef } from 'vue'
import { useWorkContextEventsStore } from '../stores/work-context-events'
import type { ContextFacts } from '../../../shared/work-contexts/events'

/**
 * Lädt die erfassten Fakten eines Arbeitsstands, sobald er sich ändert (M15, Ticket 62), für die
 * Fragen über den Reitern und die Liste im Reiter Versionen.
 */
export function useWorkContextFacts(id: () => string): {
  store: ReturnType<typeof useWorkContextEventsStore>
  known: ComputedRef<ContextFacts | undefined>
} {
  const store = useWorkContextEventsStore()
  watch(id, (current) => void store.load(current), { immediate: true })
  return { store, known: computed(() => store.facts[id()]) }
}
