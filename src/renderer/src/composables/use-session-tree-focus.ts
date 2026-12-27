import { computed, nextTick, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { Session } from '../../../shared/session'
import { activeRowKey, movedKey } from '../sessions/session-tree-rows'
import {
  ancestorKeys,
  carriedKeys,
  type TreeNode as AnyTreeNode,
  type TreeRow as AnyTreeRow
} from '../sessions/session-tree'

type TreeNode = AnyTreeNode<Session>
type TreeRow = AnyTreeRow<Session>

interface TreeFocusInputs {
  /** Die Liste des Baums (`role="tree"`). */
  tree: Readonly<Ref<HTMLElement | null>>
  nodes: ComputedRef<TreeNode[]>
  /** Zugeklapptes und die Zeilen, die danach zu sehen sind (`useSessionTreeFolds`). */
  folds: {
    rows: ComputedRef<TreeRow[]>
    collapsed: Ref<ReadonlySet<string>>
    openFolds: Ref<Set<string>>
  }
  /** Die Session im aktiven Feld. */
  currentId: () => string | undefined
  /** Zeigt den Tooltip der Zeile nach kurzem Verweilen. */
  scheduleTip: (row: TreeRow, element: HTMLElement) => void
}

/**
 * Der wandernde Tabindex im Session-Baum (infrastructure/24): Er steht auf der zuletzt fokussierten
 * Zeile, sonst auf der aktuellen Session, sonst auf der ersten Zeile. Ändert sich der Baum,
 * bleibt der Fokus in ihm, auch wenn seine Zeile wegfällt. `reveal` deckt eine Session auf.
 */
export function useSessionTreeFocus(inputs: TreeFocusInputs) {
  const { tree, folds } = inputs
  const { rows } = folds
  /** Die Zeile mit dem wandernden Tabindex. */
  const focusKey = ref<string>()
  const currentKey = computed(() => {
    const id = inputs.currentId()
    return id && `s:${id}`
  })
  const activeKey = computed(() =>
    activeRowKey(
      rows.value.map(({ node }) => node.key),
      focusKey.value,
      currentKey.value || undefined
    )
  )

  const rowOf = (key: string | undefined): TreeRow | undefined =>
    key === undefined ? undefined : rows.value.find(({ node }) => node.key === key)
  const rowElement = (key: string | undefined): HTMLElement | undefined =>
    (key && tree.value?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)) || undefined

  function focusRow(key: string | undefined): void {
    if (!key) return
    focusKey.value = key
    void nextTick(() => {
      const element = rowElement(key)
      element?.focus()
      element?.scrollIntoView({ block: 'nearest' })
    })
  }

  watch(rows, async () => {
    const focused = document.activeElement
    const inTree = !!focused && !!tree.value?.contains(focused)
    await nextTick()
    if (inTree && !tree.value?.contains(document.activeElement)) rowElement(activeKey.value)?.focus()
  })

  /** Deckt eine Session im Baum auf (Strg+Umschalt+A), ohne den Fokus zu nehmen. */
  async function reveal(sessionId: Session['id']): Promise<void> {
    const key = `s:${sessionId}`
    const above = ancestorKeys(inputs.nodes.value, key)
    if (!above) return
    folds.collapsed.value = new Set([...folds.collapsed.value].filter((one) => !above.includes(one)))
    folds.openFolds.value = new Set([...folds.openFolds.value, ...above.filter((one) => one.startsWith('fold:'))])
    focusKey.value = key
    await nextTick()
    rowElement(key)?.scrollIntoView({ block: 'nearest' })
  }

  /** Tastaturfokus auf einer Zeile: Sie nimmt den Tabindex und zeigt ihren Tooltip. */
  function focusedRow(row: TreeRow, event: FocusEvent): void {
    focusKey.value = row.node.key
    const element = event.target as HTMLElement
    if (element.matches(':focus-visible')) inputs.scheduleTip(row, element)
  }

  /** Bekommt eine Session eine neue ID, ziehen Fokus und Zugeklapptes mit um. */
  function carry(renamed: ReadonlyMap<string, string>): void {
    // Nur bei einer Änderung schreiben: Jedes Setzen landet in den Einstellungen.
    const carried = carriedKeys(folds.collapsed.value, renamed)
    if (carried) folds.collapsed.value = carried
    folds.openFolds.value = carriedKeys(folds.openFolds.value, renamed) ?? folds.openFolds.value
    focusKey.value = movedKey(focusKey.value, renamed)
  }

  return { focusKey, currentKey, activeKey, rowOf, rowElement, focusRow, focusedRow, reveal, carry }
}
