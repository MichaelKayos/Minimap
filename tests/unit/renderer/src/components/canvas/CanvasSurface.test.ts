import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { useCanvasKeys } from '@src/renderer/src/composables/use-canvas-keys'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import CanvasSurface from '@src/renderer/src/components/canvas/CanvasSurface.vue'
import { useCanvasSurface } from '@src/renderer/src/composables/use-canvas-surface'

const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))

const task = (x: number) => ({ id: 'task', position: { x, y: 1 }, data: { title: 'A' } })

function diagram() {
  const move = vi.fn()
  const connect = vi.fn()
  const editable = ref(true)
  const graph = ref({ nodes: [task(2)], edges: [] })
  let controller!: ReturnType<typeof useCanvasSurface>
  const wrapper = mount(
    defineComponent({
      setup() {
        controller = useCanvasSurface({
          graph,
          editable: () => editable.value,
          move,
          connect
        })
        useCanvasKeys({
          root: () => controller.surface.value,
          usable: () => true,
          active: () => true,
          editable: controller.editable,
          hasSelection: () => controller.selection.value.nodes.length > 0,
          remove: vi.fn(),
          undo: vi.fn(),
          redo: vi.fn(),
          selectAll: controller.selectAll,
          clearSelection: controller.clearSelection,
          move: (dx, dy) => move(controller.selection.value.nodes, dx, dy)
        })
        return () => h(CanvasSurface, { controller, nodeTypes: {}, edgeTypes: {} })
      }
    }),
    { global: { plugins: [createPinia()] } }
  )
  const pane = wrapper.getComponent({ name: 'VueFlow' })
  return { wrapper, pane, controller, editable, graph, move, connect }
}

describe('Canvas ohne Datei', () => {
  afterEach(() => {
    flow.selectedNodes.value = []
    flow.store.nodes = []
    vi.restoreAllMocks()
  })
  it('passt einmal ein, behält den Zoom und friert neue Daten bis zum Ende des Ziehens ein', async () => {
    const { wrapper, pane, controller, graph, move } = diagram()
    pane.vm.$emit('init')
    pane.vm.$emit('nodesInitialized')
    flow.viewport.value = { x: 22, y: 11, zoom: 2 }
    pane.vm.$emit('nodeDragStart', { nodes: [task(2)] })
    graph.value = { nodes: [task(12)], edges: [] }
    await nextTick()
    expect(controller.nodes.value).toEqual([task(2)])
    pane.vm.$emit('nodeDragStop', { nodes: [task(5)] })
    pane.vm.$emit('nodesInitialized')
    expect(move).toHaveBeenCalledWith(['task'], 3, 0)
    expect(controller.nodes.value).toEqual([task(12)])
    expect(controller.flow.fitView).toHaveBeenCalledTimes(1)
    expect(controller.flow.viewport.value.zoom).toBe(2)
    wrapper.unmount()
  })
  it('wählt per Tastatur auch Knoten außerhalb des Ausschnitts und lässt ausgeblendete aus', () => {
    const { wrapper, controller, move } = diagram()
    vi.spyOn(controller.surface.value!, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
    flow.store.nodes = [{ id: 'task' }, { id: 'other' }, { id: 'hidden', hidden: true }]
    const press = (key: string, ctrlKey = false) =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true, cancelable: true }))
    press('a', true)
    press('ArrowRight')
    expect(move).toHaveBeenCalledWith(['task', 'other'], 10, 0)
    press('Escape')
    expect(controller.selection.value.nodes).toEqual([])
    wrapper.unmount()
  })
  it('meldet eine Verbindung und sperrt Änderungen im Lesemodus', async () => {
    const { wrapper, pane, editable, connect, move, controller } = diagram()
    const edge = { source: 'task', target: 'end', sourceHandle: 'right', targetHandle: 'left' }
    pane.vm.$emit('connect', edge)
    expect(connect).toHaveBeenCalledWith({
      kind: 'connect',
      fromNode: 'task',
      fromSide: 'right',
      toNode: 'end',
      toSide: 'left'
    })
    editable.value = false
    await nextTick()
    pane.vm.$emit('connect', edge)
    pane.vm.$emit('selectionDragStart', { nodes: [task(2)] })
    pane.vm.$emit('selectionDragStop', { nodes: [task(3)] })
    expect(connect).toHaveBeenCalledTimes(1)
    expect(move).not.toHaveBeenCalled()
    flow.selectedNodes.value = [{ id: 'task' }]
    expect(controller.selection.value.nodes).toEqual(['task'])
    controller.clearSelection()
    expect(controller.selection.value.nodes).toEqual([])
    wrapper.unmount()
  })
})
