import { useMessages } from './use-i18n'
import { useWorkContextSuggestionsStore } from '../stores/work-context-suggestions'
import { originOf } from '../../../shared/work-contexts/suggestions'

/**
 * Herkunft der heutigen Fassung eines Eintrags als Wort (M15, Ticket 61): leer, wenn der Nutzer
 * sie schrieb. Eine Angabe des Agenten gilt nie als geprüfte Messung.
 */
export function useEntryOrigin(id: () => string): (entry: string) => string {
  const t = useMessages()
  const suggestions = useWorkContextSuggestionsStore()
  return (entry) => {
    const origin = originOf(suggestions.contributions[id()]?.origins ?? [], entry)
    const labels = t.value.workContextSuggestions
    if (!origin) return ''
    return origin.origin === 'agent' ? labels.origins.agent(origin.author ?? labels.agent) : labels.origins.system
  }
}
