import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { useCanvasPensStore } from '@src/renderer/src/stores/canvas-pens'
import { openBoard, press, SAVE_DELAY_MS, useCanvasView } from './CanvasView.testutil'

// Abbruch der Radiergeste, Stilwechsel und die Vorschau des laufenden Strichs (whiteboard-canvas/03).

const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

const strokes = [
  { id: 's1', tool: 'pen', points: [0, 100, 100, 100], color: '#ff747d', width: 4, opacity: 100, tip: 'round' },
  { id: 's2', tool: 'marker', points: [0, 200, 100, 200], color: '#ffd166', width: 12, opacity: 42, tip: 'flat' }
]
const TEXT = JSON.stringify({ nodes: [], edges: [], metadata: { minimap: { version: 1, strokes } } })

async function openDrawing() {
  const { wrapper, save, written: board } = await openBoard(TEXT)
  const pointer = async (type: string, x: number, y: number) => {
    wrapper
      .get('.vue-flow')
      .element.dispatchEvent(
        new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: x, clientY: y })
      )
    await flushPromises()
  }
  const written = () => board().metadata!.minimap.strokes
  const paths = () => wrapper.findAll('.ink-layer path')
  return { save, pointer, written, paths, pens: useCanvasPensStore() }
}

describe('Radiergeste', () => {
  it('Escape vor dem Loslassen lässt alle Striche stehen und schreibt nichts', async () => {
    vi.useFakeTimers()
    const { save, pointer, paths } = await openDrawing()
    press('e')
    await flushPromises()
    await pointer('pointerdown', 50, 90)
    await pointer('pointermove', 50, 210)
    expect(paths()).toHaveLength(0)
    press('Escape')
    await flushPromises()
    expect(paths()).toHaveLength(2)
    await pointer('pointerup', 50, 210)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(paths()).toHaveLength(2)
    expect(save).not.toHaveBeenCalled()
  })
})

describe('Stil des Stifts', () => {
  it('ein anderes Werkzeug oder ein anderer Stil ändert vorhandene Striche nicht', async () => {
    vi.useFakeTimers()
    const { save, pointer, written, paths, pens } = await openDrawing()
    const before = paths().map((path) => path.attributes())
    press('p')
    pens.change({ color: '#123456', width: 20, opacity: 30, tip: 'chisel' })
    pens.choose('marker')
    pens.change({ color: '#654321', width: 9 })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(paths().map((path) => path.attributes())).toEqual(before)
    expect(save).not.toHaveBeenCalled()
    await pointer('pointerdown', 10, 300)
    await pointer('pointerup', 80, 300)
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(written().slice(0, 2)).toEqual(strokes)
    expect(written()[2]).toMatchObject({ tool: 'marker', color: '#654321', width: 9 })
  })

  it('die Vorschau beim Zeichnen folgt Farbe, Dicke, Deckkraft und Spitze', async () => {
    const { pointer, paths, pens } = await openDrawing()
    press('p')
    const draw = async (style: Parameters<typeof pens.change>[0]) => {
      pens.change(style)
      await pointer('pointerdown', 10, 300)
      await pointer('pointermove', 80, 320)
      const shown = paths()[2]!.attributes()
      await pointer('pointercancel', 80, 320)
      return shown
    }
    expect(await draw({ color: '#123456', width: 7, opacity: 60, tip: 'round' })).toMatchObject({
      stroke: '#123456',
      'stroke-width': '7',
      opacity: '0.6',
      'stroke-linecap': 'round'
    })
    expect(await draw({ color: '#abcdef', width: 15, opacity: 100, tip: 'flat' })).toMatchObject({
      stroke: '#abcdef',
      'stroke-width': '15',
      opacity: '1',
      'stroke-linecap': 'butt'
    })
    // Auslaufend und schräg sind Flächen statt Linien.
    const taper = await draw({ tip: 'taper' })
    const chisel = await draw({ tip: 'chisel' })
    for (const area of [taper, chisel]) expect(area).toMatchObject({ fill: '#abcdef' })
    expect(chisel['d']).not.toBe(taper['d'])
  })
})
