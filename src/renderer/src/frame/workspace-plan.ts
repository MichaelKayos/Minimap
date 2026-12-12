import * as v from 'valibot'
import type { StoredLayout, StoredNode } from '../../../shared/contract/stored-layout'
import { filledEntry } from '../../../shared/contract/values'
import type { WorkspaceDraft } from '../../../shared/contract/workspace-library'
import { panes, type Layout } from './layout'
import { storable } from './layout-memory'

function savedPanes(at: StoredNode): Extract<StoredNode, { kind: 'pane' }>[] {
  return at.kind === 'pane' ? [at] : at.children.flatMap(savedPanes)
}

export function workspaceReferences(layout: StoredLayout) {
  const contents = savedPanes(layout.root).flatMap(({ content }) => content ?? [])
  const files = contents.flatMap((content) => {
    if (content?.kind !== 'file') return []
    const path = v.safeParse(filledEntry, content.path)
    return path.success ? [path.output] : []
  })
  return { files, hasSession: contents.some(({ kind }) => kind === 'session') }
}

export function workspaceUsage(geometry: StoredLayout, current: Layout | undefined) {
  const capacity = savedPanes(geometry.root).length
  const used = current ? panes(current).filter(({ content }) => storable(content)).length : 0
  return { capacity, used, fits: used <= capacity }
}

/** Die Geometrie des Entwurfs wird unabhängig vom ausgewählten Feld verglichen. */
export function draftChanged(draft: WorkspaceDraft): boolean {
  return (
    savedPanes(draft.layout.root).some(({ content }) => content) ||
    draft.layout.fixed !== draft.initial.fixed ||
    JSON.stringify(draft.layout.root) !== JSON.stringify(draft.initial.root)
  )
}

/** Verteilt die bisher sichtbaren Inhalte in stabiler Baumreihenfolge. */
export function fillWorkspace(geometry: StoredLayout, source: Layout): StoredLayout | undefined {
  // Worktree-Kopien und Dateien eines Worktrees merkt sich keine Vorlage (`toStored`).
  const filled = panes(source).filter(({ content }) => storable(content))
  if (filled.length > savedPanes(geometry.root).length) return undefined
  const active = filled.findIndex(({ id }) => id === source.active)
  let at = 0
  function fill(node: StoredNode): StoredNode {
    if (node.kind === 'split') return { ...node, children: node.children.map(fill) }
    const pane = filled[at++]
    const content = storable(pane?.content) ? pane.content : undefined
    return { kind: 'pane', ...(content && { content }), ...(pane?.locked && { locked: true }) }
  }
  return { root: fill(geometry.root), active: active < 0 ? geometry.active : active, fixed: true }
}
