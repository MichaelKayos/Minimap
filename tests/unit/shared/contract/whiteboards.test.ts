import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { boardSchema } from '@src/shared/whiteboard/schema'

/** Was zwischen Oberfläche und Hauptprozess geht (`whiteboards.save`, `whiteboards.open`). */
describe('Zeichnung im Vertrag des Whiteboards', () => {
  const style = { width: 22, opacity: 42, tip: 'flat' }
  const board = (stroke: object) => ({ strokes: [{ id: 's', points: [0, 0], ...stroke }], notes: [] })

  it('jeder Strich kommt mit vollem Stil an, auch ohne Werkzeug und Farbe', () => {
    for (const stroke of [
      { tool: 'marker', color: '#ffd15c', ...style },
      { tool: 'brush', ...style, tip: 'taper' },
      { tool: 'arrow', ...style, points: [0, 0, 5, 5] },
      style
    ])
      expect(v.parse(boardSchema, board(stroke))).toStrictEqual(board(stroke))
  })

  it('fremde Werkzeuge, Farben und Werte außerhalb der Grenzen kommen nicht durch', () => {
    for (const wrong of [
      { tool: 'lasso' },
      { color: 'url(#x)' },
      { width: 33 },
      { opacity: 0 },
      { tip: 'x' },
      { points: [1] }
    ])
      expect(v.is(boardSchema, board({ ...style, ...wrong })), JSON.stringify(wrong)).toBe(false)
  })
})
