/**
 * Ziehen: Vue Flow bewegt nur die gezogenen Knoten. Was beim Start in einer gezogenen Gruppe lag, wandert mit.
 * Ereignisse hinein, was zu tun ist heraus; rein, ohne Oberfläche.
 */
import { dragDelta } from './interaction'

interface Dragged {
  id: string
  position: { x: number; y: number }
}

/** Was Vue Flow beim Ziehen meldet: der gezogene Knoten (`node`) und alle gewählten gezogenen (`nodes`). */
export interface DragEvent {
  nodes: Dragged[]
  node?: Dragged
}

interface Drag {
  primary: string
  ids: string[]
  dragged: Set<string>
  origin: Map<string, { x: number; y: number }>
}

interface DragSession {
  /** `undefined`, wenn nichts zu ziehen ist (kein Dokument, nicht bearbeitbar, kein Knoten). */
  start(nodes: Dragged[] | undefined, event: DragEvent, editable: boolean): { primary: string } | undefined
  /** Die Mitgenommenen (nicht die von Vue Flow selbst bewegten) mit ihrer neuen Stelle. */
  move(event: DragEvent): { id: string; position: { x: number; y: number } }[]
  /** Das Ende: wohin verschoben wurde, `undefined` ohne Sitzung. `delta` ist `undefined`, wenn nichts bewegt wurde. */
  stop(event: DragEvent): { ids: string[]; delta: { dx: number; dy: number } | undefined } | undefined
}

export function createDragSession(expand: (ids: string[]) => string[] = (ids) => ids): DragSession {
  let drag: Drag | undefined
  return {
    start(nodes, event, editable) {
      const primary = (event.node ?? event.nodes[0])?.id
      if (!nodes || !editable || primary === undefined) return undefined
      const dragged = event.nodes.map((n) => n.id)
      const ids = expand(dragged)
      const origin = new Map(nodes.filter((n) => ids.includes(n.id)).map((n) => [n.id, { ...n.position }]))
      if (!origin.has(primary)) return undefined
      drag = { primary, ids, dragged: new Set(dragged), origin }
      return { primary }
    },
    move(event) {
      const current = event.node ?? event.nodes[0]
      const start = drag?.origin.get(drag.primary)
      if (!drag || !current || !start) return []
      const { dx, dy } = dragDelta(start, current.position)
      const moves: { id: string; position: { x: number; y: number } }[] = []
      for (const id of drag.ids) {
        const origin = drag.origin.get(id)
        if (!drag.dragged.has(id) && origin) moves.push({ id, position: { x: origin.x + dx, y: origin.y + dy } })
      }
      return moves
    },
    stop(event) {
      const current = event.node ?? event.nodes[0]
      const finished = drag
      drag = undefined
      const start = finished?.origin.get(finished.primary)
      if (!finished || !start) return undefined
      const delta = current ? dragDelta(start, current.position) : undefined
      return { ids: finished.ids, delta: delta && (delta.dx !== 0 || delta.dy !== 0) ? delta : undefined }
    }
  }
}
