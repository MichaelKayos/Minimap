import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { Stroke } from '@src/shared/whiteboard/stroke'
import { entry, page, withFiles } from './WhiteboardHost.testutil'

enableAutoUnmount(afterEach)
afterEach(() => document.body.replaceChildren())

const save = { ctrlKey: true }
const marker: Stroke = {
  id: 'm',
  tool: 'marker',
  points: [0, 0, 40, 0],
  color: '#ffd15c',
  width: 22,
  opacity: 42,
  tip: 'flat'
}
const brush: Stroke = { id: 'b', tool: 'brush', points: [0, 0, 40, 0, 80, 0], width: 12, opacity: 100, tip: 'taper' }
const unknown: Stroke = { id: 'u', points: [5, 5], width: 2, opacity: 100, tip: 'round' }

const fromEditor = () =>
  withFiles({
    a: { file: entry('Sessions', { page: page('grid') }), board: { strokes: [marker, brush, unknown], notes: [] } }
  })

describe('Whiteboard: Striche aus dem Editor (whiteboards, Regeln für Schritt 2)', () => {
  it('zeigt jeden mit Farbe, Dicke, Deckkraft und Spitze', async () => {
    const { wrapper } = await fromEditor()
    const [line, area] = wrapper.findAll('.strokes path').map((path) => path.attributes())
    expect(line).toMatchObject({ stroke: '#ffd15c', 'stroke-width': '22', 'stroke-linecap': 'butt', opacity: '0.42' })
    expect(area).toMatchObject({ fill: 'var(--muted)', opacity: '1' })
    expect(wrapper.get('.strokes circle').attributes()).toMatchObject({ cx: '5', cy: '5', r: '1' })
  })

  it('zeichnet daneben und speichert: Sie gehen mit vollem Stil in die Anfrage', async () => {
    const { drag, press, saves, answers, settle } = await fromEditor()
    await drag([0, 0], [50, 50])
    answers.push(entry('Sessions', { version: 'v2' }))
    await press('s', save)
    await settle()
    expect(saves[0]!.board.strokes).toStrictEqual([
      marker,
      brush,
      unknown,
      expect.objectContaining({ tool: 'pen', points: [0, 0, 50, 50], width: 4, opacity: 100, tip: 'round' })
    ])
  })

  it('„Alles löschen“ nimmt auch sie, „Rückgängig“ bringt sie unverändert zurück', async () => {
    const { button, wrapper, store } = await fromEditor()
    const shown = () => wrapper.findAll('.strokes path, .strokes circle').length
    await button('Alles löschen').trigger('click')
    expect(shown()).toBe(0)
    await button('Rückgängig').trigger('click')
    expect(shown()).toBe(3)
    expect(store.boardOf('{"kind":"grid"}')!.strokes).toEqual([marker, brush, unknown])
  })
})
