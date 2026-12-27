import { useVueFlowStore, type Node, type Edge } from '@xyflow/vue'
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import type { ConnectAction } from '../canvas/connect'
import { createDragSession, type DragEvent } from '../canvas/drag'
import { keepSelected } from '../canvas/flow'
import { useCanvasFlow } from './use-canvas-flow'
import { useCanvasConnect } from './use-canvas-connect'

interface SurfaceOptions {
  graph: Readonly<Ref<{ nodes: Node[]; edges: Edge[] }>>
  editable: () => boolean
  move: (ids: string[], dx: number, dy: number) => void
  connect: (action: ConnectAction) => void
  /** Ein Modus kann beim Ziehen weitere Knoten mitnehmen, etwa den Inhalt einer Gruppe. */
  expand?: (ids: string[]) => string[]
  hold?: (id: string | undefined) => void
}

/** Eine Instanz pro Dokument. Der Modus liefert die Geometrie und übernimmt fertige Änderungen. */
export function useCanvasSurface({ graph, editable, move, connect, expand, hold }: SurfaceOptions) {
  const uid = `canvas-${Math.random().toString(36).slice(2, 10)}`
  const flow = useCanvasFlow(uid)
  const store = useVueFlowStore()
  const surface = ref<HTMLElement>()
  const connections = useCanvasConnect({ editable, connect, surface: () => surface.value, flow })
  const selection = computed(() => ({
    nodes: flow.getSelectedNodes.value.map((n) => n.id),
    edges: flow.getSelectedEdges.value.map((e) => e.id)
  }))
  function clearSelection(): void {
    flow.removeSelectedNodes()
    flow.removeSelectedEdges()
  }
  function selectAll(): void {
    clearSelection()
    // Auch außerhalb des Ausschnitts: getNodes kennt nur das Gezeichnete.
    flow.addSelectedNodes(store.nodes.filter((n) => !n.hidden))
    flow.addSelectedEdges(store.edges.filter((e) => !e.hidden))
  }

  // Während Ziehen und Größenänderung darf ein neuer Stand den Knoten nicht zurücksetzen.
  const nodes = shallowRef<Node[]>(graph.value.nodes)
  const edges = shallowRef<Edge[]>(graph.value.edges)
  let interacting = false
  function show(): void {
    nodes.value = keepSelected(graph.value.nodes, nodes.value)
    edges.value = keepSelected(graph.value.edges, edges.value)
  }
  watch(graph, () => {
    if (!interacting) show()
  })
  function beginInteraction(id: string): void {
    interacting = true
    hold?.(id)
  }
  function endInteraction(): void {
    hold?.(undefined)
    interacting = false
    show()
  }
  const drag = createDragSession(expand)
  function dragStart(event: DragEvent): void {
    const started = drag.start(graph.value.nodes, event, editable())
    if (started) beginInteraction(started.primary)
  }
  function dragMove(event: DragEvent): void {
    for (const { id, position } of drag.move(event)) flow.updateNode(id, { position })
  }
  function dragStop(event: DragEvent): void {
    const stopped = drag.stop(event)
    if (!stopped) return
    const { ids, delta } = stopped
    if (delta && editable()) move(ids, delta.dx, delta.dy)
    endInteraction()
  }

  return {
    uid,
    flow,
    store,
    surface,
    nodes,
    edges,
    editable,
    selection,
    clearSelection,
    selectAll,
    beginInteraction,
    endInteraction,
    dragStart,
    dragMove,
    dragStop,
    connections
  }
}
