import type { PaneId } from '../../../shared/pane'
import { arrange, type Box } from '../sessions/split-view'
import type { Content, Edge } from './layout'
import { advance, type Frame, type ViewEvent } from './main-view'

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
  const { view } = advance(before, step)
  if (view === before.view || view.kind !== 'open') return undefined
  return arrange(view.layout.root, viewport).panes.get(view.layout.active)
}
