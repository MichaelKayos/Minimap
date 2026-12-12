import type { ComputedRef, Ref } from 'vue'
import type { Session } from '../../../shared/session'
import { firstOpenable, typeAheadIndex, type TreeNode, type TreeRow as AnyTreeRow } from '../sessions/session-tree'
import { treeKey, type TreeKeyAction } from '../sessions/session-tree-keys'
import { rowStarts } from '../sessions/session-tree-rows'
import { TypedWord } from '../terminal/typed-word'
import { useMessages } from './use-i18n'

type TreeRow = AnyTreeRow<Session>
type Applied = Exclude<TreeKeyAction<TreeRow>, { kind: 'menu' }>

/** Was der Baum (SessionTree.vue) den Tasten leiht: Zeilen, Fokus, Suchfeld und seine Aktionen. */
interface TreeKeysDeps {
  rows: ComputedRef<TreeRow[]>
  activeKey: ComputedRef<string | undefined>
  searching: ComputedRef<boolean>
  query: Ref<string>
  focusRow: (key: string | undefined) => void
  setOpen: (node: TreeNode<Session>, open: boolean) => void
  activate: (row: TreeRow) => void
  openSession: (session: Session) => void
  openShell: (id: string) => void
  openMenu: (event: KeyboardEvent, row: TreeRow) => void
  hideTip: () => void
  search: () => { focus: () => void; select: () => void } | null | undefined
  /** Fokus auf den Knopf eines leeren Baums; `false`, wenn es keinen bedienbaren gibt. */
  focusEmptyAction: () => boolean
}

/**
 * Die Tastatur im Session-Baum (`treeKey`) und im Suchfeld darüber: Pfeile,
 * Auf- und Zuklappen, Öffnen, Menü, Tippen zum Springen, Enter und Esc in der Suche.
 */
export function useSessionTreeKeys(deps: TreeKeysDeps) {
  const { rows, activeKey, searching, query, focusRow } = deps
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
    const action = treeKey(event, rows.value, activeKey.value, { searching: searching.value, typing: typed.typing() })
    if (!action) return
    if (action.kind === 'menu') return deps.openMenu(event, action.row)
    event.preventDefault()
    apply(action)
  }

  const applying: { [K in Applied['kind']]: (action: Extract<Applied, { kind: K }>) => void } = {
    focus: ({ key }) => focusRow(key),
    open: ({ rows: opened, open }) => opened.forEach(({ node }) => deps.setOpen(node, open)),
    activate: ({ row }) => deps.activate(row),
    search: () => focusSearch(),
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

  /** Auf die Aktion bei leerer Liste, sonst in den Baum oder ins Suchfeld. */
  function focusTree(): void {
    const key = activeKey.value
    if (deps.focusEmptyAction()) return
    if (key) focusRow(key)
    else focusSearch()
  }

  function focusSearch(): void {
    deps.search()?.focus()
    deps.search()?.select()
  }

  function searchKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const first = firstOpenable(rows.value)
      focusRow(first?.key ?? rows.value[0]?.node.key)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      openFirst(event.target)
    } else if (event.key === 'Escape' && query.value) {
      event.preventDefault()
      event.stopPropagation()
      query.value = ''
    }
  }

  /** Enter im Suchfeld: die erste Session oder Shell. */
  function openFirst(search: EventTarget | null): void {
    const first = firstOpenable(rows.value)
    if (!first) return
    // Die geöffnete Session soll die Tastatur bekommen; die Suche hält sie sonst fest (TerminalPane.vue).
    if (search instanceof HTMLElement) search.blur()
    if (first.kind === 'shell') deps.openShell(first.shell.id)
    else deps.openSession(first.session)
  }

  function clearSearch(): void {
    query.value = ''
    focusSearch()
  }

  return { navigate, focusTree, focusSearch, searchKeydown, clearSearch }
}
