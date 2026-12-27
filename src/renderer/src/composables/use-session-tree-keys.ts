import type { ComputedRef } from 'vue'
import type { Session } from '../../../shared/session'
import { typeAheadIndex, type TreeNode, type TreeRow as AnyTreeRow } from '../sessions/session-tree'
import { treeKey, type TreeKeyAction } from '../util/tree-keys'
import { rowStarts } from '../sessions/session-tree-rows'
import { TypedWord } from '../terminal/typed-word'
import { useMessages } from './use-i18n'

type TreeRow = AnyTreeRow<Session>
type Applied = Exclude<TreeKeyAction<TreeRow>, { kind: 'menu' }>

/** Was der Baum (SessionTree.vue) den Tasten leiht: Zeilen, Fokus und seine Aktionen. */
interface TreeKeysDeps {
  rows: ComputedRef<TreeRow[]>
  activeKey: ComputedRef<string | undefined>
  focusRow: (key: string | undefined) => void
  setOpen: (node: TreeNode<Session>, open: boolean) => void
  activate: (row: TreeRow) => void
  openMenu: (event: KeyboardEvent, row: TreeRow) => void
  hideTip: () => void
  /** `/`: die Suche mit „Sessions“ (suche/07, Q27). */
  openSearch: () => void
  /** Fokus auf den Knopf eines leeren Baums; `false`, wenn es keinen bedienbaren gibt. */
  focusEmptyAction: () => boolean
}

/**
 * Die Tastatur im Session-Baum (`treeKey`): Pfeile, Auf- und Zuklappen, Öffnen,
 * Menü, Tippen zum Springen und `/` für die Suche.
 */
export function useSessionTreeKeys(deps: TreeKeysDeps) {
  const { rows, activeKey, focusRow } = deps
  const t = useMessages()

  const typed = new TypedWord()

  const startsOf = (row: TreeRow): string[] => rowStarts(row.node, t.value.sidebar.ended)

  function typeAhead(key: string, index: number): void {
    const found = typeAheadIndex(rows.value.map(startsOf), typed.add(key), index)
    if (found !== undefined) focusRow(rows.value[found]!.node.key)
  }

  function navigate(event: KeyboardEvent): void {
    // Tasten auf „Erneut versuchen“ gehören dem Knopf.
    if (!(event.target as Element).matches('[role="treeitem"]')) return
    deps.hideTip()
    const action = treeKey(event, rows.value, activeKey.value, { typing: typed.typing() })
    if (!action) return
    if (action.kind === 'menu') return deps.openMenu(event, action.row)
    event.preventDefault()
    apply(action)
  }

  const applying: { [K in Applied['kind']]: (action: Extract<Applied, { kind: K }>) => void } = {
    focus: ({ key }) => focusRow(key),
    open: ({ rows: opened, open }) => opened.forEach(({ node }) => deps.setOpen(node, open)),
    activate: ({ row }) => deps.activate(row),
    search: () => deps.openSearch(),
    type: ({ key }) =>
      typeAhead(
        key,
        rows.value.findIndex(({ node }) => node.key === activeKey.value)
      ),
    stay: () => undefined
  }

  function apply<K extends Applied['kind']>(action: Extract<Applied, { kind: K }>): void {
    applying[action.kind as K](action)
  }

  /** Auf die Aktion bei leerer Liste, sonst in den Baum. */
  function focusTree(): void {
    if (deps.focusEmptyAction()) return
    focusRow(activeKey.value)
  }

  return { navigate, focusTree }
}
