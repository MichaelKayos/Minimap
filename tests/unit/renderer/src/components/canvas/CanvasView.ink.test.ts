import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { CanvasSaveResult } from '@src/shared/canvas/model'
import CanvasView from '@src/renderer/src/components/canvas/CanvasView.vue'
import { HASH, press, SAVE_DELAY_MS, useCanvasView } from './CanvasView.testutil'

// Zeichnen auf einem Board: Haftnotiz, Stift, Radierer, Escape und der Schutz neuerer Erweiterungen (whiteboard-canvas/03).

const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

const boards: { unmount(): void }[] = []
afterEach(() => {
  for (const wrapper of boards.splice(0)) wrapper.unmount()
})

const board = (minimap?: Record<string, unknown>) =>
  JSON.stringify({
    nodes: [{ id: 'a', type: 'text', x: 0, y: 0, width: 100, height: 50, text: 'Eins' }],
    edges: [],
    ...(minimap ? { metadata: { minimap } } : {})
  })

/** Was zuletzt geschrieben wurde, so weit die Fälle es lesen. */
type Written = { nodes: Record<string, unknown>[]; metadata: { minimap: { strokes: unknown[] } } }

async function openBoard(text = board()) {
  const save = vi.fn((_: { text: string }) => Promise.resolve<CanvasSaveResult>({ kind: 'saved', hash: 'h2' }))
  const mounted = mountWithApp(CanvasView, {
    props: { path: 'zeichnen.canvas', scope: 'project', active: true, name: 'Skizze', headingId: 'kopf' },
    api: { canvas: { save } },
    attach: true
  })
  boards.push(mounted.wrapper)
  mounted.api.emit('whiteboardLibrary.update', {
    scope: 'project',
    path: 'zeichnen.canvas',
    state: { kind: 'text', text, hash: HASH }
  })
  await flushPromises()
  const { wrapper } = mounted
  const button = (label: string) => wrapper.findAll('button').find((b) => b.attributes('aria-label') === label)!
  const surface = () => wrapper.get('.vue-flow').element
  const pointer = (type: string, x: number, y: number) =>
    surface().dispatchEvent(
      new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: x, clientY: y })
    )
  const written = () => {
    const last = save.mock.calls.at(-1)?.[0]
    return last ? (JSON.parse(last.text) as Written) : undefined
  }
  return { wrapper, save, button, pointer, written }
}

describe('Zeichnen auf einem Board', () => {
  it('legt eine Haftnotiz als gelben Textknoten mit minimap.kind an', async () => {
    vi.useFakeTimers()
    const { button, written } = await openBoard()
    await button('Haftnotiz').trigger('click')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written()?.nodes.at(-1)).toMatchObject({ type: 'text', color: '3', minimap: { kind: 'sticky' } })
  })

  it('zeichnet einen Strich mit dem Stil des Werkzeugs als einen Schritt', async () => {
    vi.useFakeTimers()
    const { wrapper, button, pointer, written } = await openBoard()
    await button('Zeichnen').trigger('click')
    expect(wrapper.get('[role="toolbar"][aria-label="Zeichnen"]').text()).toContain('Stift · 4 px')
    expect(wrapper.find('[role="dialog"][aria-label="Stift einstellen"]').exists()).toBe(true)
    pointer('pointerdown', 10, 10)
    pointer('pointermove', 40, 30)
    pointer('pointerup', 80, 20)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    const strokes = written()?.metadata.minimap.strokes
    expect(strokes).toEqual([
      expect.objectContaining({ tool: 'pen', points: [10, 10, 40, 30, 80, 20], width: 4, opacity: 100, tip: 'round' })
    ])
    expect(wrapper.findAll('.ink-layer path')).toHaveLength(1)
    // Rückgängig nimmt den ganzen Strich zurück.
    press('z', { ctrlKey: true })
    await flushPromises()
    expect(wrapper.findAll('.ink-layer path')).toHaveLength(0)
  })

  it('zeigt einen Pfeil des schnellen Zeichnens mit Spitze, und der Radierer trifft sie', async () => {
    vi.useFakeTimers()
    const arrow = { id: 'p', tool: 'arrow', points: [0, 100, 100, 100], color: '#ff747d', width: 4 }
    const pen = { ...arrow, id: 's', tool: 'pen', points: [0, 300, 100, 300], color: 'url(#x)' }
    const { wrapper, button, pointer, written } = await openBoard(board({ version: 1, strokes: [arrow, pen] }))
    const paths = wrapper.findAll('.ink-layer path')
    expect(paths.map((path) => path.attributes('stroke'))).toEqual(['#ff747d', 'var(--muted)'])
    expect(paths[0]!.attributes('d')).toMatch(/^M0,100 L100,100 M\S+ L100,100 L\S+$/)
    await button('Zeichnen').trigger('click')
    await button('Radierer').trigger('click')
    // Neben dem Schaft, auf einer Seite der Spitze; an derselben Stelle des Stiftstrichs ist nichts.
    for (const y of [109, 309]) {
      pointer('pointerdown', 84, y)
      pointer('pointerup', 84, y)
    }
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written()?.metadata.minimap.strokes).toEqual([pen])
  })

  it('Rückgängig und Wiederholen sind gesperrt, solange es keinen Schritt gibt', async () => {
    const { button, pointer } = await openBoard()
    const locked = () => ['Rückgängig', 'Wiederholen'].map((label) => 'disabled' in button(label).attributes())
    expect(locked()).toEqual([true, true])
    await button('Zeichnen').trigger('click')
    pointer('pointerdown', 10, 10)
    pointer('pointerup', 80, 20)
    await flushPromises()
    expect(locked()).toEqual([false, true])
    await button('Rückgängig').trigger('click')
    expect(locked()).toEqual([true, false])
    await button('Wiederholen').trigger('click')
    expect(locked()).toEqual([false, true])
  })

  it('verwirft einen mit Escape abgebrochenen Strich und beendet danach den Zeichenmodus', async () => {
    vi.useFakeTimers()
    const { wrapper, button, pointer, save } = await openBoard()
    await button('Zeichnen').trigger('click')
    pointer('pointerdown', 10, 10)
    pointer('pointermove', 40, 30)
    await flushPromises()
    expect(wrapper.findAll('.ink-layer path')).toHaveLength(1)
    press('Escape')
    pointer('pointerup', 80, 20)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(save).not.toHaveBeenCalled()
    expect(wrapper.findAll('.ink-layer path')).toHaveLength(0)
    // Escape schließt erst die Palette, dann den Zeichenmodus.
    press('Escape')
    press('Escape')
    await flushPromises()
    expect(wrapper.find('[role="toolbar"][aria-label="Zeichnen"]').exists()).toBe(false)
    expect(button('Auswahl').attributes('aria-pressed')).toBe('true')
  })

  it('radiert getroffene Striche mit einer Geste und stellt sie mit einem Schritt wieder her', async () => {
    vi.useFakeTimers()
    const strokes = [
      { id: 's1', points: [0, 100, 100, 100], color: '#ff747d', width: 4 },
      { id: 's2', points: [0, 200, 100, 200] },
      { id: 's3', points: [0, 300, 100, 300] }
    ]
    const { wrapper, pointer, written } = await openBoard(board({ version: 1, strokes }))
    expect(wrapper.findAll('.ink-layer path')).toHaveLength(3)
    press('e')
    await flushPromises()
    pointer('pointerdown', 50, 90)
    pointer('pointermove', 50, 210)
    pointer('pointerup', 50, 210)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written()?.metadata.minimap.strokes).toEqual([strokes[2]])
    press('z', { ctrlKey: true })
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written()?.metadata.minimap.strokes).toEqual(strokes)
  })

  it('verschiebt einen getroffenen Strich als einen Schritt; daneben bewegt sich nichts', async () => {
    vi.useFakeTimers()
    const strokes = [{ id: 's1', points: [0, 100, 100, 100], fremd: 1 }]
    const { pointer, written, save } = await openBoard(board({ version: 1, strokes }))
    press('m')
    await flushPromises()
    pointer('pointerdown', 50, 400)
    pointer('pointerup', 90, 450)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(save).not.toHaveBeenCalled()
    pointer('pointerdown', 50, 101)
    pointer('pointermove', 60, 121)
    pointer('pointerup', 70, 141)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written()?.metadata.minimap.strokes).toEqual([{ id: 's1', points: [20, 140, 120, 140], fremd: 1 }])
  })

  it('sperrt Zeichnen in einer neueren Erweiterung und zeigt den Grund', async () => {
    const { wrapper, button } = await openBoard(board({ version: 7, strokes: [] }))
    expect(button('Zeichnen').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Neueres Format, nur Ansicht')
    press('p')
    await flushPromises()
    expect(wrapper.find('[role="toolbar"][aria-label="Zeichnen"]').exists()).toBe(false)
  })
})
