import { sessionSearchTakesKey } from '../frame/session-search-key'
import { useDialogsStore } from '../stores/dialogs'
import { usePageFiltersStore } from '../stores/page-filters'
import { useViewStore } from '../stores/view'
import { useKeys } from './use-keys'

/**
 * Strg+F öffnet die Suche mit „Sessions“ (suche/07, Q13), im Erfassen vor dem Terminal.
 * Auf Board, Feature Backlog und Inbox geht die Taste weiter an den Filter der Seite,
 * solange er zu sehen ist und der Fokus nicht in der Seitenleiste liegt; liegt ein
 * Vollbild darüber, ist keine Seite vorn und die Suche öffnet sich. Wem die Taste
 * gilt, entscheidet `sessionSearchTakesKey`.
 */
export function useSessionSearchKey(): void {
  const dialogs = useDialogsStore()
  const mainView = useViewStore()
  const filters = usePageFiltersStore()
  useKeys(
    {
      'sessions-search': ({ target }) => {
        const page = mainView.page
        if (!sessionSearchTakesKey(target, page, filters.has(page))) return false
        return dialogs.openAppSearch('sessions')
      }
    },
    { capture: true }
  )
}
