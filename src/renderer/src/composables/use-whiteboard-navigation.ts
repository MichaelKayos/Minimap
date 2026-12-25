/**
 * Die Wege der Whiteboard-Seitenleiste in den Hauptbereich (whiteboards/08, Spec Entscheidungen 2,
 * 11 und 13): eine Ansicht der Übersicht, die Vorlagen oder ein Board im Editor. Ist ein anderes
 * Board offen, fragt es vorher (`stores/whiteboard-editor.ts`); sagt es nein, bleibt alles, wie es
 * ist. Zeilen der Liste und der Name in der Kopfzeile nehmen dieselben Wege.
 */
import { computed } from 'vue'
import type { WhiteboardScope } from '../../../shared/contract/whiteboard-library'
import { useWhiteboardEditorStore } from '../stores/whiteboard-editor'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '../stores/whiteboard-overview'
import { useWhiteboardScopeStore } from '../stores/whiteboard-scope'
import { useWhiteboardTemplatesStore } from '../stores/whiteboard-templates'
import { useViewStore } from '../stores/view'
import { shownView, type OverviewView } from '../whiteboards/overview-filter'
import { useSidebarActions } from './use-sidebar-actions'

/** Was der Editor von einem Board braucht. */
interface BoardTarget {
  id: string
  path: string
  name: string
}

export function useWhiteboardNavigation() {
  const view = useViewStore()
  const actions = useSidebarActions()
  const editor = useWhiteboardEditorStore()
  const library = useWhiteboardLibraryStore()
  const overview = useWhiteboardOverviewStore()
  const scope = useWhiteboardScopeStore()
  const templates = useWhiteboardTemplatesStore()

  /** Die Ansicht, die die Übersicht zeigt; eine verschwundene Gruppe gilt als „Alle Whiteboards“. */
  const shown = computed(() =>
    shownView(overview.view, library.library?.scope === scope.scope ? library.library.groups : [])
  )

  /** Statt „Alle Whiteboards“ steht ein Board, die Vorlagen oder eine andere Ansicht (Kopfzeile). */
  const item = computed(() => !!library.opened || templates.shown || shown.value !== 'all')

  /** Ob das Board `path` des Bereichs, ohne Angabe des gewählten, im Editor offen ist. */
  const isOpen = (path: string, within = scope.scope): boolean =>
    library.opened?.scope === within && library.opened.path === path

  async function showView(next: OverviewView): Promise<void> {
    if (!(await editor.leave())) return
    library.close()
    templates.hide()
    overview.show(next)
    await actions.openPage('whiteboards')
  }

  async function showTemplates(): Promise<void> {
    if (!(await editor.leave())) return
    library.close()
    templates.show()
    await actions.openPage('whiteboards')
  }

  /** Wechselt den Speicherbereich; aus einem offenen Board erst nach dessen Rückfrage und in die Übersicht. */
  async function showScope(next: WhiteboardScope): Promise<void> {
    if (next === scope.scope || !(await editor.leave())) return
    library.close()
    scope.choose(next)
  }

  /**
   * Öffnet ein Board des gewählten Bereichs oder von `scope`, der dann der gewählte ist; mit `within` gilt danach diese
   * Ansicht, etwa die Gruppe des Boards im Baum. `false`: Das offene Board oder die Seite davor blieb, und mit ihr alles.
   */
  async function openBoard(
    board: BoardTarget,
    { within, scope: target = scope.scope }: { within?: OverviewView | undefined; scope?: WhiteboardScope } = {}
  ): Promise<boolean> {
    if (!isOpen(board.path, target) && !(await editor.leave())) return false
    const before = { opened: library.opened, scope: scope.scope }
    scope.choose(target)
    library.open({ scope: target, path: board.path, name: board.name })
    if (!(await actions.openPage('whiteboards'))) {
      scope.choose(before.scope)
      if (before.opened) library.open(before.opened)
      else library.close()
      return false
    }
    if (within !== undefined) overview.show(within)
    overview.remember(board.id)
    return true
  }

  /** Aktuell ist eine Ansicht nur, solange die Übersicht steht und kein Board offen ist. */
  const currentView = computed<OverviewView | undefined>(() =>
    view.page === 'whiteboards' && !library.opened && !templates.shown ? shown.value : undefined
  )

  /** Die Vorlagen sind aktuell, solange sie statt der Kacheln stehen. */
  const templatesCurrent = computed(() => view.page === 'whiteboards' && !library.opened && templates.shown)

  return { shown, item, currentView, templatesCurrent, isOpen, showView, showTemplates, showScope, openBoard }
}
