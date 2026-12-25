import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { open, openBoard, press, SAVE_DELAY_MS, useCanvasView } from './CanvasView.testutil'

// Zoom, Einpassen, Verschieben des Ausschnitts und die Wahl einer Karte mit der Tastatur (whiteboard-canvas/03, Kriterium 1).

const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

beforeEach(() => {
  for (const spy of [flow.zoomIn, flow.zoomOut, flow.fitView, flow.fitBounds, flow.setViewport]) spy.mockClear()
  flow.viewport.value = { x: 0, y: 0, zoom: 1 }
})
/** Der Platzhalter zeichnet keine Karten: Hier stehen ihre Hüllen, wie Vue Flow sie baut, mit einem Knopf darin. */
function addCards(pane: Element, ids: string[]): void {
  for (const id of ids) {
    const card = pane.appendChild(document.createElement('div'))
    card.className = 'vue-flow__node'
    card.dataset['id'] = id
    card.tabIndex = 0
    card.appendChild(document.createElement('button'))
  }
}

async function openCards(text?: string) {
  const app = await openBoard(text)
  const pane = app.wrapper.get<HTMLElement>('.vue-flow').element
  addCards(pane, ['a', 'b'])
  const card = (id: string) => pane.querySelector<HTMLElement>(`[data-id="${id}"]`)!
  return { ...app, pane, card }
}

/** Taste am Element, das dafür den Fokus bekommt. */
async function pressAt(element: HTMLElement, key: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
  element.focus()
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  element.dispatchEvent(event)
  await flushPromises()
  return event
}

const selected = () => flow.selectedNodes.value.map(({ id }) => id)

describe('Der Ausschnitt mit der Tastatur', () => {
  it('die Fläche nimmt den Fokus, hat einen Namen und gibt ihn mit Tab wieder ab', async () => {
    const { pane } = await openCards()
    expect(pane.getAttribute('tabindex')).toBe('0')
    expect(pane.getAttribute('aria-label')).toBe('Zeichenfläche')
    expect((await pressAt(pane, 'Tab')).defaultPrevented).toBe(false)
    expect((await pressAt(pane, 'Tab', { shiftKey: true })).defaultPrevented).toBe(false)
  })

  it('+ und − zoomen, 0 passt ein, Pfeile verschieben; geschrieben wird nichts', async () => {
    vi.useFakeTimers()
    const { pane, save } = await openCards()
    expect((await pressAt(pane, '+')).defaultPrevented).toBe(true)
    await pressAt(pane, '-')
    await pressAt(pane, '0')
    await pressAt(pane, 'ArrowRight')
    await pressAt(pane, 'ArrowDown', { shiftKey: true })
    expect(flow.zoomIn).toHaveBeenCalledOnce()
    expect(flow.zoomOut).toHaveBeenCalledOnce()
    expect(flow.fitView).toHaveBeenCalledOnce()
    expect(flow.setViewport.mock.calls).toEqual([[{ x: -80, y: 0, zoom: 1 }], [{ x: 0, y: -10, zoom: 1 }]])
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS * 2)
    expect(save).not.toHaveBeenCalled()
  })

  it('0 passt auch nach dem ersten Einpassen wieder ein', async () => {
    const { pane, vueFlow } = await openCards()
    vueFlow().vm.$emit('init')
    vueFlow().vm.$emit('nodesInitialized')
    expect(flow.fitView).toHaveBeenCalledOnce()
    await pressAt(pane, '0')
    await pressAt(pane, '0')
    expect(flow.fitView).toHaveBeenCalledTimes(3)
  })

  it('Einpassen zählt Striche mit und lässt ein leeres Board stehen', async () => {
    const metadata = { minimap: { version: 1, strokes: [{ id: 's', points: [500, 500, 900, 700], width: 10 }] } }
    const drawn = await openCards(JSON.stringify({ nodes: [], edges: [], metadata }))
    await pressAt(drawn.pane, '0')
    expect(flow.fitBounds).toHaveBeenCalledExactlyOnceWith(
      { x: 495, y: 495, width: 410, height: 210 },
      expect.anything()
    )
    drawn.wrapper.unmount()
    flow.fitBounds.mockClear()
    const empty = await openCards(JSON.stringify({ nodes: [], edges: [] }))
    await pressAt(empty.pane, '0')
    expect(flow.fitBounds).not.toHaveBeenCalled()
    expect(flow.fitView).not.toHaveBeenCalled()
  })

  it('gilt nur mit Fokus auf der Fläche: nicht nirgends, in Leisten, Textfeldern oder Knöpfen einer Karte', async () => {
    const { wrapper, pane, card } = await openCards()
    press('+')
    const field = pane.appendChild(document.createElement('textarea'))
    for (const other of [
      field,
      card('a').querySelector('button')!,
      wrapper.get<HTMLElement>('.palette button').element
    ])
      for (const key of ['+', '0', 'ArrowRight', 'Enter'])
        expect((await pressAt(other, key)).defaultPrevented).toBe(false)
    expect(flow.zoomIn).not.toHaveBeenCalled()
    expect(flow.setViewport).not.toHaveBeenCalled()
    expect(selected()).toEqual([])
  })

  it('die Dateivorschau bleibt, wie sie war: kein Fokus auf der Fläche, keine dieser Tasten', async () => {
    const { wrapper } = await open()
    const pane = wrapper.get<HTMLElement>('.vue-flow').element
    expect(pane.hasAttribute('tabindex')).toBe(false)
    addCards(pane, ['a'])
    const card = pane.querySelector<HTMLElement>('[data-id="a"]')!
    for (const key of ['+', '-', '0', 'ArrowRight', 'Enter', ' '])
      expect((await pressAt(card, key)).defaultPrevented).toBe(false)
    expect(flow.setViewport).not.toHaveBeenCalled()
  })
})

describe('Eine Karte mit der Tastatur wählen', () => {
  it('jede Karte hat Art und Inhalt als Namen', async () => {
    const { wrapper } = await openCards()
    const nodes = wrapper.getComponent({ name: 'VueFlow' }).props('nodes') as { ariaLabel?: string }[]
    expect(nodes.map(({ ariaLabel }) => ariaLabel)).toEqual(['Text · Eins', 'Text · Zwei'])
  })

  it('Enter und Leertaste wählen genau die Karte mit Fokus und lösen sie wieder', async () => {
    const { card } = await openCards()
    expect((await pressAt(card('a'), 'Enter')).defaultPrevented).toBe(true)
    expect(selected()).toEqual(['a'])
    await pressAt(card('b'), ' ')
    expect(selected()).toEqual(['b'])
    await pressAt(card('b'), 'Enter')
    expect(selected()).toEqual([])
    await pressAt(card('a'), 'Enter')
    await pressAt(card('a'), 'Escape')
    expect(selected()).toEqual([])
  })

  it('Pfeile verschieben die gewählte Karte, ohne Auswahl den Ausschnitt', async () => {
    vi.useFakeTimers()
    const { card, save } = await openCards()
    await pressAt(card('a'), 'Enter')
    flow.setViewport.mockClear()
    await pressAt(card('a'), 'ArrowRight')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(JSON.parse(save.mock.calls.at(-1)![0].text).nodes[0]).toMatchObject({ id: 'a', x: 10 })
    expect(flow.setViewport).not.toHaveBeenCalled()
    await pressAt(card('a'), 'Escape')
    await pressAt(card('a'), 'ArrowRight')
    expect(flow.setViewport).toHaveBeenCalledOnce()
  })

  it('nach Entf geht der Fokus auf die Fläche', async () => {
    const { card, pane } = await openCards()
    await pressAt(card('a'), 'Enter')
    await pressAt(card('a'), 'Delete')
    expect(document.activeElement).toBe(pane)
  })

  it('im Zeichenmodus wählt Enter keine Karte', async () => {
    const { card } = await openCards()
    press('m')
    await flushPromises()
    await pressAt(card('a'), 'Enter')
    expect(selected()).toEqual([])
  })
})
