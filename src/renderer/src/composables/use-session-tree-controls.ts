import type { Session } from '../../../shared/session'
import type { TreeNode, TreeRow as AnyTreeRow } from '../sessions/session-tree'
import type { useSessionTreeArchive } from './use-session-tree-archive'
import type { useSessionTreeFocus } from './use-session-tree-focus'
import type { useSessionTreeFolds } from './use-session-tree-folds'
import { useSessionTreeKeys } from './use-session-tree-keys'
import { useSessionTreeMenu } from './use-session-tree-menu'

type TreeRow = AnyTreeRow<Session>
type Focus = Pick<
  ReturnType<typeof useSessionTreeFocus>,
  'activeKey' | 'focusKey' | 'focusRow' | 'rowOf' | 'rowElement'
>
type Folds = Pick<ReturnType<typeof useSessionTreeFolds>, 'rows' | 'setOpen' | 'toggle'>

/** Was der Baum (SessionTree.vue) Tastatur und Kontextmenü leiht: Fokus, Zeilen und seine Aktionen. */
interface TreeControlsDeps {
  focus: Focus
  folds: Folds
  archiving: ReturnType<typeof useSessionTreeArchive>
  activate: (row: TreeRow) => void
  hideTip: () => void
  labelOf: (row: TreeRow) => string
  openSession: (session: Session) => void
  newTerminal: (node: TreeNode<Session>) => void
  /** `/`: die Suche mit „Sessions“ (suche/07, Q27). */
  openSearch: () => void
  /** Fokus auf den Knopf eines leeren Baums; `false`, wenn es keinen bedienbaren gibt. */
  focusEmptyAction: () => boolean
  emit: Parameters<typeof useSessionTreeMenu>[0]['emit']
}

/**
 * Die Bedienung des Session-Baums (infrastructure/27): Tastatur (`useSessionTreeKeys`) und
 * Kontextmenü (`useSessionTreeMenu`) brauchen einander. Die Taste für das Menü öffnet es,
 * und das geschlossene Menü gibt den Fokus an den Baum zurück.
 */
export function useSessionTreeControls(deps: TreeControlsDeps) {
  const { focus, folds, archiving } = deps
  const { navigate, focusTree } = useSessionTreeKeys({
    rows: folds.rows,
    activeKey: focus.activeKey,
    focusRow: focus.focusRow,
    setOpen: folds.setOpen,
    activate: deps.activate,
    openMenu: (event, row) => openMenuFromKeyboard(event, row),
    hideTip: deps.hideTip,
    openSearch: deps.openSearch,
    focusEmptyAction: deps.focusEmptyAction
  })
  const { menu, menuView, showMenu, openMenuFromKeyboard, closeMenu } = useSessionTreeMenu({
    rowOf: focus.rowOf,
    rowElement: focus.rowElement,
    focusKey: focus.focusKey,
    focusRow: focus.focusRow,
    focusTree,
    hideTip: deps.hideTip,
    labelOf: deps.labelOf,
    openSession: deps.openSession,
    toggle: folds.toggle,
    newTerminal: deps.newTerminal,
    archive: archiving.archive,
    archiveAll: archiving.archiveAll,
    archivingFolds: archiving.archivingFolds,
    emit: deps.emit
  })
  return { navigate, focusTree, menu, menuView, showMenu, closeMenu }
}
