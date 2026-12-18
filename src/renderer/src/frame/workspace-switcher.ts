import type { StoredLayout, StoredNode } from '../../../shared/contract/stored-layout'
import type { LayoutPreset, SavedView, WorkspaceDraft } from '../../../shared/contract/workspace-library'
import type { Messages } from '../../../shared/i18n'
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

/** Eine gespeicherte Ansicht oder Vorlage, wie ihr Menü sie bearbeitet. */
export type WorkspaceMenuEntry = { id: string; name: string; kind: 'preset' | 'view' }

/** Nur eine gespeicherte Ansicht oder Vorlage hat ein Menü (infrastructure/27, aus `use-workspace-row-menu.ts`). */
export function rowMenuEntry(row: WorkspacePickerEntry): WorkspaceMenuEntry | undefined {
  return row.id && row.manage ? { id: row.id, name: row.name, kind: row.manage } : undefined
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

const shape = (root: StoredNode): StoredLayout => ({ root, active: 0, durable: true })

/** Woraus die Auswahl der Workspaces ihre Gruppen baut. */
export interface PickerSources {
  titles: Pick<Messages['workspace'], 'current' | 'currentGroup' | 'drafts' | 'views' | 'presets'>
  /** Die behaltene Anordnung, solange ein gespeicherter Workspace offen ist. */
  remembered: StoredLayout | null
  /** Die Anordnung im Hauptbereich. */
  arrangement: Layout | undefined
  activeId: string | null
  draft: WorkspaceDraft | null
  views: readonly SavedView[]
  presets: readonly LayoutPreset[]
  query: string
  locale: string
}

/**
 * Die Gruppen der Auswahl: die Arbeitsanordnung, eine ungespeicherte Ansicht, gespeicherte
 * Ansichten und Vorlagen, gefiltert nach dem Suchtext; leere Gruppen fehlen. Mit einem offenen
 * Workspace zeigt „Aktuelle Anordnung“ die behaltene, sonst die im Hauptbereich.
 */
export function pickerGroups(sources: PickerSources): WorkspacePickerGroup[] {
  const cached = sources.remembered ? layoutPreview(sources.remembered) : undefined
  const working: WorkspacePickerEntry = {
    key: 'current',
    id: null,
    name: sources.titles.current,
    layout: sources.activeId ? cached : sources.arrangement
  }
  const { draft } = sources
  const drafts: WorkspacePickerEntry[] = draft ? [{ ...draft, key: draft.id, layout: layoutPreview(draft.layout) }] : []
  const views = sources.views.map((entry): WorkspacePickerEntry => ({
    ...entry,
    key: entry.id,
    manage: 'view',
    layout: layoutPreview(entry.layout)
  }))
  const presets = sources.presets.map((entry): WorkspacePickerEntry => ({
    ...entry,
    key: entry.id,
    manage: 'preset',
    preset: entry,
    layout: layoutPreview(entry.layout)
  }))
  const phrase = sources.query.trim().toLocaleLowerCase(sources.locale)
  const base = [
    { key: 'currentGroup', rows: [working] },
    { key: 'drafts', rows: drafts },
    { key: 'views', rows: views },
    { key: 'presets', rows: presets }
  ] as const
  return base
    .map(({ key, rows }) => ({
      title: sources.titles[key],
      key,
      rows: rows.filter((row) => row.name.toLocaleLowerCase(sources.locale).includes(phrase))
    }))
    .filter(({ rows }) => rows.length)
}

/** Die Formen der Neuanlage aus dem Clickdummy. */
export const workspaceShapes = [
  { key: 'single', layout: shape(leaf) },
  { key: 'row', layout: shape(split('row', [leaf, leaf])) },
  { key: 'column', layout: shape(split('column', [leaf, leaf])) },
  { key: 'largeLeft', layout: shape(split('row', [leaf, split('column', [leaf, leaf])], [58, 42])) },
  { key: 'four', layout: shape(split('row', [split('column', [leaf, leaf]), split('column', [leaf, leaf])])) }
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
