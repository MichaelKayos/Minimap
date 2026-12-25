import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { openBoard, press, SAVE_DELAY_MS, useCanvasView } from './CanvasView.testutil'

// Was der Inspektor zu Gruppe und Verbindung zeigt, was ihn nicht öffnet, und die Haftnotiz auf dem Board
// (whiteboard-canvas/03 und 07).

const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

const sticky = { id: 'h', type: 'text', x: 500, y: 0, width: 100, height: 50, text: 'Merken', color: '3' }
const TEXT = JSON.stringify({
  nodes: [
    { id: 'g', type: 'group', x: -20, y: -20, width: 440, height: 100, label: 'Phase 1' },
    { id: 'a', type: 'text', x: 0, y: 0, width: 100, height: 50, text: 'Eins' },
    { id: 'b', type: 'text', x: 300, y: 0, width: 100, height: 50, text: 'Zwei' },
    { ...sticky, minimap: { kind: 'sticky' } }
  ],
  edges: [{ id: 'k', fromNode: 'a', toNode: 'b', label: 'dann' }]
})

/** Das Board mit `details`: öffnet den Inspektor zur Auswahl. */
async function openDetails() {
  const app = await openBoard(TEXT)
  const { wrapper } = app
  const details = async () => {
    await wrapper.get('[aria-label="Weitere Aktionen zur Auswahl"]').trigger('click')
    await flushPromises()
    await wrapper
      .findAll('[role="menuitem"]')
      .find((entry) => entry.text() === 'Details öffnen')!
      .trigger('click')
    await flushPromises()
    return wrapper.get('aside.inspector')
  }
  return { ...app, details }
}

describe('Inspektor zu Gruppe und Verbindung', () => {
  it('zeigt eine Gruppe mit Namen, Lage und den Karten in ihr', async () => {
    const { details } = await openDetails()
    flow.selectedNodes.value = [{ id: 'g' }]
    await flushPromises()
    const inspector = await details()
    expect(inspector.get('.title .kind').text()).toBe('Gruppe')
    expect(inspector.get('.title strong').text()).toBe('Phase 1')
    expect(inspector.get('input[name="width"]').element).toHaveProperty('value', '440')
    const entries = inspector.findAll('button.action').map((b) => b.text())
    expect(entries).toEqual(expect.arrayContaining(['Eins', 'Zwei']))
    expect(entries).not.toContain('Merken')
  })

  it('zeigt eine Verbindung mit beiden Enden, ohne Position und Größe', async () => {
    const { details } = await openDetails()
    flow.selectedEdges.value = [{ id: 'k' }]
    await flushPromises()
    const inspector = await details()
    expect(inspector.get('.title .kind').text()).toBe('Verbindung')
    expect(inspector.get('.title strong').text()).toMatch(/Eins.*Zwei/)
    expect(inspector.find('input[name="width"]').exists()).toBe(false)
  })

  it('Verbinden legt die Kante an und lässt den Inspektor zu', async () => {
    vi.useFakeTimers()
    const { wrapper, vueFlow, written } = await openDetails()
    const ends = { source: 'b', target: 'h', sourceHandle: 'right', targetHandle: 'left' }
    vueFlow().vm.$emit('connectStart', { nodeId: 'b', handleId: 'right', handleType: 'source' })
    vueFlow().vm.$emit('connect', ends)
    vueFlow().vm.$emit('connectEnd', new MouseEvent('mouseup'))
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written().edges).toHaveLength(2)
    expect(wrapper.find('aside.inspector').exists()).toBe(false)
  })
})

describe('Haftnotiz auf dem Board', () => {
  it('lässt sich verschieben und bleibt dabei eine Haftnotiz', async () => {
    vi.useFakeTimers()
    const { written } = await openDetails()
    flow.selectedNodes.value = [{ id: 'h' }]
    await flushPromises()
    press('ArrowDown')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written().nodes.at(-1)).toEqual({ ...sticky, y: 10, minimap: { kind: 'sticky' } })
  })

  it('lässt sich entfernen und zurückholen', async () => {
    vi.useFakeTimers()
    const { written } = await openDetails()
    flow.selectedNodes.value = [{ id: 'h' }]
    await flushPromises()
    press('Delete')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written().nodes.map(({ id }) => id)).toEqual(['g', 'a', 'b'])
    press('z', { ctrlKey: true })
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written().nodes.map(({ id }) => id)).toEqual(['g', 'a', 'b', 'h'])
  })

  it('eine neue schreibt nur das Board; die Gruppen der Bibliothek ruft sie nicht auf', async () => {
    vi.useFakeTimers()
    const { api, written } = await openDetails()
    const library = Object.entries(api.whiteboardLibrary).flatMap(([id, call]) =>
      vi.isMockFunction(call) ? [{ id, mock: call.mock, before: call.mock.calls.length }] : []
    )
    expect(library.length).toBeGreaterThan(0)
    press('n')
    await flushPromises()
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written().nodes.at(-1)).toMatchObject({ minimap: { kind: 'sticky' } })
    expect(library.filter(({ mock, before }) => mock.calls.length > before).map(({ id }) => id)).toEqual([])
  })
})
