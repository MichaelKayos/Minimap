import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, shallowRef, reactive } from 'vue'
import { afterEach, describe, it, expect, vi } from 'vitest'
import type { WorkflowHistory } from '@src/shared/workflows/edit'
import { mountWithApp } from '@tests/unit/mount'
import WorkflowCanvas from '@src/renderer/src/components/workflows/WorkflowCanvas.vue'
import WorkflowShape from '@src/renderer/src/components/workflows/WorkflowShape.vue'

const flow = await vi.hoisted(async () => (await import('../canvas/xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('../canvas/xyflow-stub.testutil')).xyflowModule(flow))
let mounted: { unmount: () => void } | undefined
afterEach(() => {
  mounted?.unmount()
  flow.selectedNodes.value = []
  flow.selectedEdges.value = []
  vi.restoreAllMocks()
})
function setup() {
  const history = shallowRef<WorkflowHistory>({
    past: [],
    future: [],
    present: { id: 'demo', name: 'Plan', nodes: [], lanes: [], flows: [] }
  })
  const editable = shallowRef(true)
  const host = defineComponent({
    setup: () => () =>
      h(WorkflowCanvas, {
        history: history.value,
        editable: editable.value,
        'onUpdate:history': (next: WorkflowHistory) => {
          history.value = next
        }
      })
  })
  const { wrapper } = mountWithApp(host, { attach: true })
  mounted = wrapper
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
  const click = async (selector: string) => {
    await wrapper.get(selector).trigger('click')
    await flushPromises()
  }
  const action = async (title: string) => {
    await wrapper
      .findAll('button')
      .find((b) => b.text() === title)!
      .trigger('click')
    await flushPromises()
  }
  return { history, editable, wrapper, click, action }
}

describe('Workflow-Canvas ohne Datei', () => {
  it('zeichnet runde Import-Ereignisse und passt bei weniger Platz nur den automatischen Ausschnitt an', async () => {
    flow.fitView.mockClear()
    flow.store.dimensions = reactive({ width: 840, height: 500 })
    const { wrapper, history } = setup()
    const item = { id: 's', kind: 'start' as const, x: 0, y: 0, width: 90, height: 60 }
    history.value = { ...history.value, present: { ...history.value.present, nodes: [item] } }
    await flushPromises()
    expect(wrapper.getComponent({ name: 'VueFlow' }).props('nodes')).toMatchObject([
      { position: { x: 15, y: 0 }, width: 60, height: 60 }
    ])
    expect(item.width).toBe(90)
    flow.store.dimensions.width = 420
    await flushPromises()
    expect(flow.fitView).toHaveBeenCalledOnce()
    await wrapper.get('.stage').trigger('wheel')
    flow.store.dimensions.width = 380
    await flushPromises()
    expect(flow.fitView).toHaveBeenCalledOnce()
    flow.store.dimensions = { width: 0, height: 0 }
  })
  it('fügt am Plus ein verbundenes Element hinzu, verschiebt es und geht schrittweise zurück', async () => {
    const { wrapper, history, click, action } = setup()
    await click('[data-kind=start]')
    await click('[aria-label="Element anfügen"]')
    await click('[data-kind=agent]')
    const [start, agent] = history.value.present.nodes
    expect(history.value.present.flows).toMatchObject([{ sourceId: start!.id, targetId: agent!.id }])
    const pane = wrapper.getComponent({ name: 'VueFlow' })
    const drag = (x: number) => ({ nodes: [{ id: agent!.id, position: { x, y: agent!.y } }] })
    pane.vm.$emit('nodeDragStart', drag(agent!.x))
    pane.vm.$emit('nodeDragStop', drag(agent!.x + 20))
    await flushPromises()
    expect(history.value.present.nodes[1]!.x).toBe(agent!.x + 20)
    expect(history.value.present.flows).toHaveLength(1)
    await action('Rückgängig')
    expect(history.value.present.nodes[1]!.x).toBe(agent!.x)
    await action('Rückgängig')
    expect(history.value.present.nodes).toHaveLength(1)
    expect(history.value.present.flows).toHaveLength(0)
    await action('Wiederholen')
    expect(history.value.present.nodes).toHaveLength(2)
  })
  it('verbindet über den Zielmodus, bearbeitet die Kante und sperrt Änderungen beim Überwachen', async () => {
    const { wrapper, history, click, action, editable } = setup()
    await click('[data-kind=end]')
    await click('[data-kind=start]')
    await action('Verbinden')
    flow.selectedNodes.value = [{ id: history.value.present.nodes[0]!.id }]
    await flushPromises()
    expect(history.value.present.flows).toHaveLength(0)
    const pane = wrapper.getComponent({ name: 'VueFlow' })
    const nodes = pane.props('nodes') as { id: string; data: { actions: { select: (id: string) => void } } }[]
    nodes[0]!.data.actions.select(nodes[0]!.id)
    await flushPromises()
    const edge = history.value.present.flows[0]!
    expect(edge.targetId).toBe(history.value.present.nodes[0]!.id)
    flow.selectedNodes.value = []
    flow.selectedEdges.value = [{ id: edge.id }]
    await flushPromises()
    const condition = wrapper.findAll('input').at(-1)!
    await condition.setValue('true')
    expect(history.value.present.flows[0]!.condition).toBe('true')
    editable.value = false
    await flushPromises()
    expect(wrapper.find('[data-kind=start]').exists()).toBe(false)
    expect(wrapper.getComponent({ name: 'VueFlow' }).props('nodesDraggable')).toBe(false)
  })
  it('führt von der Prüfung zum Element, mit F6 zum Inspektor und per Tastatur zur Kopie', async () => {
    const { wrapper, history, click, action } = setup()
    await click('[data-kind=human]')
    await click('[data-kind=end]')
    await action('Prüfen')
    await action('Mensch · Nicht erreichbar')
    const editor = wrapper.get('.editor')
    await editor.trigger('keydown', { key: 'F6' })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('.inspector').element)
    await editor.trigger('keydown', { key: 'c', ctrlKey: true })
    await editor.trigger('keydown', { key: 'v', ctrlKey: true })
    await flushPromises()
    expect(history.value.present.nodes.at(-1)?.kind).toBe('human')
  })
  it('öffnet einen Teilprozess und erhält die äußere Ansicht über den Rückweg', async () => {
    const { history, click, action } = setup()
    await click('[data-kind=subprocess]')
    await action('Teilprozess öffnen')
    await click('[data-kind=start]')
    expect(history.value.present.nodes[1]?.parentId).toBe(history.value.present.nodes[0]?.id)
    await action('Teilprozess')
    await click('[data-kind=end]')
    expect(history.value.present.nodes[2]?.parentId).toBeUndefined()
  })
  it('behält Typ, Name und Status im zugänglichen Namen der kompakten Form', async () => {
    const select = vi.fn()
    const { wrapper } = mountWithApp(WorkflowShape, {
      props: {
        id: 'a',
        data: {
          kind: 'agent',
          title: 'Review',
          status: 'Wartet',
          label: 'Agent · Review · Wartet',
          editable: false,
          actions: { select, append: vi.fn() }
        }
      }
    })
    mounted = wrapper
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Agent · Review · Wartet')
    await button.trigger('keydown', { key: 'Enter' })
    expect(select).toHaveBeenCalledWith('a')
  })
})
