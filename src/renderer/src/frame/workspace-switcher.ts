import type { StoredLayout, StoredNode } from '../../../shared/contract/stored-layout'
import type { LayoutPreset } from '../../../shared/contract/workspace-library'
import { fromStored } from './layout-memory'
import { panes, type Layout } from './layout'

export interface WorkspacePickerEntry {
  key: string
  id: string | null
  name: string
  layout?: Layout | undefined
  preset?: LayoutPreset | undefined
  manage?: 'view' | 'preset' | undefined
}

export interface WorkspacePickerGroup {
  key: string
  title: string
  rows: WorkspacePickerEntry[]
}

const leaf: StoredNode = { kind: 'pane' }
const split = (direction: 'row' | 'column', children: StoredNode[], shares = [50, 50]): StoredNode => ({
  kind: 'split',
  direction,
  children,
  shares
})

const fixed = (root: StoredNode): StoredLayout => ({ root, active: 0, fixed: true })

/** Die Formen der Neuanlage aus dem Clickdummy. */
export const workspaceShapes = [
  { key: 'single', layout: fixed(leaf) },
  { key: 'row', layout: fixed(split('row', [leaf, leaf])) },
  { key: 'column', layout: fixed(split('column', [leaf, leaf])) },
  { key: 'largeLeft', layout: fixed(split('row', [leaf, split('column', [leaf, leaf])], [58, 42])) },
  { key: 'four', layout: fixed(split('row', [split('column', [leaf, leaf]), split('column', [leaf, leaf])])) }
] as const

export function layoutPreview(layout: StoredLayout): Layout {
  // Ein gültiger gespeicherter Baum enthält mindestens ein Feld.
  return fromStored(layout, 1, (content) => content, true)!
}

export function previewCounts(layout: Layout | undefined): { total: number; used: number } {
  const list = layout ? panes(layout) : []
  return { total: list.length, used: list.filter(({ content }) => !!content).length }
}

type SwitcherKey = Pick<KeyboardEvent, 'key' | 'altKey'>

export function switcherKey({ key, altKey }: SwitcherKey, index: number, groups: readonly number[]) {
  if (!groups.length) return undefined
  const last = groups.length - 1
  if (key === 'Enter' && index < 0) return 'choose'
  if (key === 'Home' && index >= 0) return 0
  if (key === 'End' && index >= 0) return last
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return undefined
  if (altKey) return outerGroup(key, index, groups)
  if (key === 'ArrowDown') return Math.min(index + 1, last)
  if (index < 0) return last
  return index === 0 ? 'search' : index - 1
}

function outerGroup(key: 'ArrowUp' | 'ArrowDown', index: number, groups: readonly number[]): number {
  const distinct = [...new Set(groups)]
  const at = index < 0 ? 0 : distinct.indexOf(groups[index]!) + (key === 'ArrowDown' ? 1 : -1)
  const group = distinct[Math.max(0, Math.min(at, distinct.length - 1))]
  return groups.indexOf(group!)
}

type Rectangle = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>
type Size = Pick<DOMRect, 'width' | 'height'>

/** Die Bibliothek bleibt auch bei einer kurzen oder schmalen Arbeitsfläche im Fenster. */
export function pickerPosition(anchor: Rectangle | undefined, align: 'start' | 'end', box: Size, viewport: Size) {
  const inset = 8
  const x = align === 'end' ? (anchor?.right ?? viewport.width - inset) - box.width : (anchor?.left ?? inset)
  const below = (anchor?.bottom ?? inset) + 5
  const above = (anchor?.top ?? inset) - box.height - 5
  const y = below + box.height > viewport.height - inset && above >= inset ? above : below
  return {
    left: Math.max(inset, Math.min(x, viewport.width - box.width - inset)),
    top: Math.max(inset, Math.min(y, viewport.height - box.height - inset))
  }
}
