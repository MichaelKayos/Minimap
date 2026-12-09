import { ref, watch, type Ref } from 'vue'
import type { SessionStatus } from '../../../shared/session'
import { filterAfterCounts, isFilteredOut, toggledFilter, type StatusCount } from '../sessions/status-filter'

/**
 * Der Filter eines Fensters zu den Zählern `counts`. Er hebt sich selbst auf,
 * sobald keine Session mehr seinen Status hat.
 */
export function useStatusFilter(counts: () => readonly StatusCount[]): {
  filter: Ref<SessionStatus | undefined>
  toggle: (status: SessionStatus) => void
  clear: () => SessionStatus | undefined
  filteredOut: (session: { status?: SessionStatus | undefined }) => boolean
} {
  const filter = ref<SessionStatus>()
  watch(counts, (latest) => {
    filter.value = filterAfterCounts(filter.value, latest)
  })
  return {
    filter,
    toggle: (status) => {
      filter.value = toggledFilter(filter.value, status)
    },
    /** Hebt den Filter auf und sagt, welcher es war. */
    clear: () => {
      const before = filter.value
      filter.value = undefined
      return before
    },
    filteredOut: (session) => isFilteredOut(filter.value, session)
  }
}
