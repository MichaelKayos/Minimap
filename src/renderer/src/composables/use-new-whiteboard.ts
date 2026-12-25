import { useDrawerStore } from '../stores/drawer'
import { useViewStore } from '../stores/view'
import { useWhiteboardCreateDialogStore } from '../stores/whiteboard-create-dialog'
import { useWhiteboardEditorStore } from '../stores/whiteboard-editor'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardScopeStore } from '../stores/whiteboard-scope'
import { useSidebarActions } from './use-sidebar-actions'

/**
 * „Neues Whiteboard“ aus der Übersicht und der Kopfzeile der Seitenleiste (whiteboard-canvas/02):
 * Ein offenes Board schreibt oder verwirft erst (wie der Weg zur Bibliothek), dann steht die
 * Übersicht, und der Dialog legt im gewählten Bereich an. Bleibt das Board, öffnet nichts.
 */
export function useNewWhiteboard(): () => Promise<void> {
  const actions = useSidebarActions()
  const dialog = useWhiteboardCreateDialogStore()
  const editor = useWhiteboardEditorStore()
  const library = useWhiteboardLibraryStore()
  const scope = useWhiteboardScopeStore()
  const mainView = useViewStore()
  const drawer = useDrawerStore()

  return async () => {
    drawer.close()
    if (!(await editor.leave())) return
    library.close()
    // Steht die Übersicht schon, bleibt der Verlauf, wie er ist.
    if (mainView.page !== 'whiteboards' && !(await actions.openPage('whiteboards'))) return
    dialog.show({ scope: scope.scope })
  }
}
