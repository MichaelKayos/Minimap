import { computed, ref, watch } from 'vue'
import type { Ticket } from '../../../shared/workflow/model'
import type { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { filterTickets, filtersActive as filtersActiveOf, type Attention } from '../workflow/board-view'

type Navigation = Pick<
  ReturnType<typeof useWorkflowNavigationStore>,
  'query' | 'openOnly' | 'showArchived' | 'setOpenOnly'
>

interface BoardFilterInputs {
  /** Das Feature des Boards; ein Wechsel setzt den Zähler-Filter zurück. */
  feature: () => string | undefined
  tickets: () => readonly Ticket[]
  sessionState: Parameters<typeof filterTickets>[2]
  typeName: (type: string) => string
}

/**
 * Was das Board zeigt (infrastructure/27): Suche und „Nur offene“ (`useWorkflowNavigationStore`), dazu
 * die Zähler „braucht dich“ und „läuft“, die die Karten wie im Raster filtern. Archivierte nur
 * mit „Archiv zeigen“, dann in ihrer eigenen Spalte.
 */
export function useBoardFilter(inputs: BoardFilterInputs, navigation: Navigation) {
  const attention = ref<Attention>()
  watch(inputs.feature, () => (attention.value = undefined))

  function toggleAttention(status: Attention): void {
    attention.value = attention.value === status ? undefined : status
  }

  const filter = computed(() => ({
    query: navigation.query,
    openOnly: navigation.openOnly,
    attention: attention.value,
    showArchived: navigation.showArchived
  }))
  const filtersActive = computed(() => filtersActiveOf(filter.value))
  const shown = computed(
    () => filterTickets(inputs.tickets(), filter.value, inputs.sessionState, inputs.typeName).shown
  )

  function resetFilters(): void {
    navigation.query = ''
    attention.value = undefined
    if (navigation.openOnly) navigation.setOpenOnly(false)
  }

  return { attention, toggleAttention, filtersActive, shown, resetFilters }
}
