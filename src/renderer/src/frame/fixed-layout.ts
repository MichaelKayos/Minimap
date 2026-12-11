import type { PaneId } from '../../../shared/pane'
import {
  activate,
  paneOfFile,
  paneOfSession,
  paneOfShell,
  panes,
  placePane,
  replace,
  sameContent,
  split,
  type Content,
  type Edge,
  type Layout,
  type Pane
} from './layout'

/** Ist derselbe Inhalt bereits geöffnet, genügt es, sein Feld zu aktivieren. */
export function paneShowing(layout: Layout, content: Content): Pane | undefined {
  if (content.kind === 'file') return paneOfFile(layout, content.path)
  if (content.kind === 'shell') return paneOfShell(layout, content.shell)
  return paneOfSession(layout, content.id)
}

/** Platzwahl in Lesereihenfolge, vom Ausgangsfeld bis zum Ende und dann ab dem Anfang. */
export function freeSlot(layout: Layout, anchor = layout.active): Pane | undefined {
  const slots = panes(layout)
  const found = slots.findIndex(({ id }) => id === anchor)
  const at = Math.max(found, 0)
  return [...slots.slice(at), ...slots.slice(0, at)].find(({ content, locked }) => !content && !locked)
}

export function freeLayout(layout: Layout): Layout {
  const { fixed: _fixed, ...free } = layout
  return layout.fixed ? free : layout
}

interface Placement {
  layout: Layout
  pane: PaneId
}

/** Eine Reservierung lässt eine frühere Referenz stehen, bis der Start gelungen ist. */
function placeInSlot(layout: Layout, pane: PaneId, content: Content | undefined): Placement {
  const next = content ? replace(layout, pane, content) : layout
  return { layout: activate(next, pane), pane }
}

export interface CapacityRequest {
  layout: Layout
  label: string
  total: number
  occupied: number
  additional: number
  replacements: { pane: PaneId; index: number; content: Content }[]
}

export type CapacityChoice = { mode: 'expand' } | { mode: 'replace'; pane: PaneId }

export function capacityFor(
  layout: Layout,
  detail: Pane | undefined,
  content: Content | undefined,
  protectedPane?: PaneId
): Omit<CapacityRequest, 'label'> {
  const slots = panes(layout)
  const occupied = slots.filter(({ content: entry }) => entry !== undefined).length
  const free = slots.filter(({ content: entry, locked }) => !entry && !locked).length
  const newContent = !content || (!paneShowing(layout, content) && !sameContent(content, detail?.content))
  const needed = Number(!!detail) + Number(newContent)
  const replacements =
    needed === 1
      ? slots.flatMap(({ id, locked, content: entry }, index) =>
          entry && !locked && id !== protectedPane && !sameContent(entry, content)
            ? [{ pane: id, index: index + 1, content: entry }]
            : []
        )
      : []
  return { layout, total: slots.length, occupied, additional: needed - free, replacements }
}

export function fitFixed(
  layout: Layout,
  detail: Pane | undefined,
  content: Content | undefined,
  anchor: PaneId,
  replacement?: PaneId
): Placement | undefined {
  const vacant = replacement === undefined ? layout : replace(layout, replacement, undefined)
  const detailSlot = detail ? freeSlot(vacant, anchor) : undefined
  if (detail && !detailSlot) return undefined
  // Das mitgebrachte Feld behält seinen laufenden Inhalt und seine ID.
  const withDetail = detail && detailSlot ? placePane(vacant, detailSlot.id, detail) : vacant
  const existing = content && paneShowing(withDetail, content)
  if (existing) return { layout: activate(withDetail, existing.id), pane: existing.id }
  const pane = freeSlot(withDetail, detail?.id ?? anchor)?.id
  if (pane === undefined) return undefined
  return placeInSlot(withDetail, pane, content)
}

export function expandFixed(
  layout: Layout,
  detail: Pane | undefined,
  content: Content | undefined,
  anchor: PaneId,
  edge: Edge,
  fresh: () => PaneId
): Placement {
  let free = freeLayout(layout)
  if (detail) {
    const slot = freeSlot(free, anchor)
    if (slot) free = placePane(free, slot.id, detail)
    else free = placePane(split(free, anchor, edge, detail.id), detail.id, detail)
  }
  const existing = content && paneShowing(free, content)
  if (existing) return { layout: activate(free, existing.id), pane: existing.id }
  const slot = freeSlot(free, detail?.id ?? anchor)
  if (slot) return placeInSlot(free, slot.id, content)
  const pane = fresh()
  return { layout: split(free, detail?.id ?? anchor, edge, pane, content), pane }
}
