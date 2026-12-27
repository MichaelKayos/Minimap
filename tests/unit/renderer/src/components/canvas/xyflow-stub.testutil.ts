import { vi } from 'vitest'

// Platzhalter für Vue Flow in den Tests von CanvasView (CanvasView*.test.ts): Vue Flow braucht eine echte Fläche;
// hier steht ein Platzhalter, dessen Ereignisse die Tests selbst auslösen. Die Testdatei holt Zustand und Modul in
// `vi.hoisted` und `vi.mock` mit einem dynamischen Import.

/** Auswahl, Ansicht und Store, die der Platzhalter teilt; die Tests setzen sie selbst. */
export async function flowState() {
  const { ref } = await import('vue')
  return {
    fitView: vi.fn(),
    fitBounds: vi.fn(),
    setViewport: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    selectedNodes: ref<{ id: string }[]>([]),
    selectedEdges: ref<{ id: string }[]>([]),
    viewport: ref({ x: 0, y: 0, zoom: 1 }),
    store: {
      dimensions: { width: 0, height: 0 },
      nodes: [] as { id: string; hidden?: boolean }[],
      edges: [] as { id: string; hidden?: boolean }[]
    }
  }
}

export type FlowState = Awaited<ReturnType<typeof flowState>>

/** Das Modul `@xyflow/vue` für `vi.mock`. */
export async function xyflowModule(flow: FlowState) {
  const { defineComponent: define, h: render } = await import('vue')
  const noop = (): void => undefined
  return {
    VueFlowInjection: Symbol('VueFlow'),
    Position: { Top: 'top', Right: 'right', Bottom: 'bottom', Left: 'left' },
    Background: define({ name: 'Background', setup: () => () => null }),
    Handle: define({ name: 'Handle', setup: () => () => null }),
    NodeResizer: define({ name: 'NodeResizer', setup: () => () => null }),
    EdgeLabelRenderer: define({ name: 'EdgeLabelRenderer', setup: () => () => null }),
    VueFlow: define({
      name: 'VueFlow',
      props: ['id', 'nodes', 'edges', 'nodesDraggable', 'nodesConnectable', 'edgesReconnectable'],
      emits: [
        'update:nodes',
        'update:edges',
        'init',
        'nodesInitialized',
        'connectStart',
        'connect',
        'connectEnd',
        'reconnectStart',
        'reconnect',
        'reconnectEnd',
        'nodeDoubleClick',
        'nodeContextMenu',
        'edgeContextMenu',
        'nodeDragStart',
        'nodeDrag',
        'nodeDragStop',
        'selectionDragStart',
        'selectionDrag',
        'selectionDragStop'
      ],
      setup:
        (_props, { slots }) =>
        () =>
          render('div', { class: 'vue-flow' }, slots['default']?.())
    }),
    setupVueFlow: () => ({
      fitView: flow.fitView,
      fitBounds: flow.fitBounds,
      setCenter: vi.fn(),
      setViewport: flow.setViewport,
      zoomIn: flow.zoomIn,
      zoomOut: flow.zoomOut,
      screenToFlowPosition: (point: { x: number; y: number }) => point,
      updateNode: vi.fn(),
      updateNodeDimensions: noop,
      getSelectedNodes: flow.selectedNodes,
      getSelectedEdges: flow.selectedEdges,
      addSelectedNodes: vi.fn((nodes: { id: string }[]) => (flow.selectedNodes.value = nodes)),
      addSelectedEdges: vi.fn((edges: { id: string }[]) => (flow.selectedEdges.value = edges)),
      removeSelectedNodes: vi.fn((nodes?: { id: string }[]) => {
        const gone = new Set(nodes?.map(({ id }) => id))
        flow.selectedNodes.value = nodes ? flow.selectedNodes.value.filter(({ id }) => !gone.has(id)) : []
      }),
      removeSelectedEdges: vi.fn(() => (flow.selectedEdges.value = [])),
      getNode: (id: string) => ({ id }),
      getInternalNode: vi.fn(),
      viewport: flow.viewport
    }),
    useVueFlowStore: () => flow.store
  }
}
