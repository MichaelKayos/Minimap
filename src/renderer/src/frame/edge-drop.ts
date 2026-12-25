import type { PaneId } from '../../../shared/pane'
import { arrange, type Box } from '../sessions/split-view'
import type { Content, Edge } from './layout'
import { advance, viewOf, type Frame } from './main-view'
import type { ViewEvent } from './view-reducer'

/** Eine Kante eines Feldes oder der äußere Rand des Workspace. */
export interface DropTarget {
  pane: PaneId | 'root'
  edge: Edge
}

export function splitAtEdge(target: DropTarget, content?: Content): ViewEvent {
  const { pane, edge } = target
  return pane === 'root' ? { type: 'splitRoot', edge, content } : { type: 'split', pane, edge, content }
}

export function moveToEdge(target: DropTarget, pane: PaneId): ViewEvent {
  return { type: 'move', pane, target: target.pane, edge: target.edge }
}

/** Die gezeichnete Stelle nach demselben Reducer-Schritt wie beim Loslassen. */
export function edgeDropBox(
  before: Frame,
  step: ViewEvent,
  viewport: { width: number; height: number }
): Box | undefined {
  const view = viewOf(advance(before, step))
  if (view === viewOf(before) || view.kind !== 'open') return undefined
  return arrange(view.layout.root, viewport).panes.get(view.layout.active)
}
