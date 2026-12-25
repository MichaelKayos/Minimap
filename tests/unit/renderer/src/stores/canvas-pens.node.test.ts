import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { PEN_PRESETS } from '@src/renderer/src/canvas/ink'
import { useCanvasPensStore } from '@src/renderer/src/stores/canvas-pens'

beforeEach(() => setActivePinia(createPinia()))

describe('Zeichenwerkzeuge (whiteboard-canvas/03)', () => {
  it('merkt sich die Einstellungen je Werkzeug getrennt', () => {
    const pens = useCanvasPensStore()
    pens.change({ color: '#ff747d', tip: 'chisel' })
    pens.choose('marker')
    expect(pens.style).toEqual(PEN_PRESETS.marker)
    pens.choose('pen')
    expect(pens.style).toMatchObject({ color: '#ff747d', tip: 'chisel', width: 4 })
  })

  it('hält Dicke und Deckkraft in ihren Grenzen und setzt ein Werkzeug zurück', () => {
    const pens = useCanvasPensStore()
    pens.change({ width: 99, opacity: 1 })
    expect(pens.style).toMatchObject({ width: 32, opacity: 10 })
    pens.change({ opacity: 140 })
    expect(pens.style?.opacity).toBe(100)
    pens.change({ width: 0.2, opacity: 55.6 })
    expect(pens.style).toMatchObject({ width: 1, opacity: 56 })
    pens.reset()
    expect(pens.style).toEqual(PEN_PRESETS.pen)
  })

  it('kehrt von Radierer und Verschieben zum letzten Zeichenwerkzeug zurück; dort gibt es keinen Stil', () => {
    const pens = useCanvasPensStore()
    pens.choose('brush')
    pens.toggle('eraser')
    expect(pens.style).toBeUndefined()
    pens.change({ width: 20 })
    pens.reset()
    pens.toggle('move')
    expect(pens.tool).toBe('move')
    pens.toggle('move')
    expect(pens.tool).toBe('brush')
    expect(pens.style).toEqual(PEN_PRESETS.brush)
  })
})
