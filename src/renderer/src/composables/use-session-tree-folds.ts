import { computed, ref, type ComputedRef } from 'vue'
import type { Session } from '../../../shared/session'
import type { TreeNode as AnyTreeNode, TreeRow } from '../sessions/session-tree'
import { useSessionTreeCollapsedStore } from '../stores/session-tree-collapsed'

type TreeNode = AnyTreeNode<Session>

/**
 * Auf- und Zuklappen im Session-Baum: zugeklappte Überschriften und Sessions,
 * gemerkt je Umgebung (`environmentPath`), und die geöffneten „n beendet“, die
 * nur gelten, solange das Fenster offen ist. Während der Suche ist alles offen.
 */
export function useSessionTreeFolds(
  environmentPath: () => string | undefined,
  nodes: ComputedRef<TreeNode[]>,
  searching: ComputedRef<boolean>
) {
  const collapsedStore = useSessionTreeCollapsedStore()
  /** Zugeklappte Überschriften und Sessions, gemerkt je Umgebung. „n beendet“ ist neu immer zu. */
  const collapsed = computed<ReadonlySet<string>>({
    get: () => collapsedStore.collapsedOf(environmentPath()),
    set: (keys) => collapsedStore.setCollapsed(environmentPath(), keys)
  })
  const openFolds = ref(new Set<string>())

  function setOpen(node: TreeNode, open: boolean): void {
    if (node.kind === 'fold') {
      const next = new Set(openFolds.value)
      if (open) next.add(node.key)
      else next.delete(node.key)
      openFolds.value = next
      return
    }
    const next = new Set(collapsed.value)
    if (open) next.delete(node.key)
    else next.add(node.key)
    collapsed.value = next
  }

  function toggle(row: TreeRow<Session>): void {
    if (row.expanded === undefined || searching.value) return
    setOpen(row.node, !row.expanded)
  }

  /** „Alle zuklappen“: jede Überschrift und Session mit Kindern, auch „n beendet“. */
  function collapseAll(): void {
    const keys = new Set<string>()
    const walk = (list: readonly TreeNode[]): void =>
      list.forEach((node) => {
        if (node.kind !== 'fold' && node.children.length) keys.add(node.key)
        walk(node.children)
      })
    walk(nodes.value)
    collapsed.value = keys
    openFolds.value = new Set()
  }

  return { collapsed, openFolds, setOpen, toggle, collapseAll }
}
