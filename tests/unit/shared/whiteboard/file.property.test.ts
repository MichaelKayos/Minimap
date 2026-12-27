/**
 * Eigenschaft von Leser und Schreiber der Whiteboard-Dateien (app-whiteboards/05). Fester `seed`: Jeder Lauf prüft
 * dieselben Fälle.
 */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { INKS } from '@src/shared/whiteboard/board'
import { readWhiteboard, whiteboardText } from '@src/shared/whiteboard/file'
import { boardSchema } from '@src/shared/whiteboard/schema'
import { STROKE_TIPS, STROKE_TOOLS } from '@src/shared/whiteboard/stroke'

const params = { seed: 338, numRuns: 200 }

const id = fc.uuid()
const position = fc.integer({ min: -5000, max: 5000 })
const strokes = fc.uniqueArray(
  fc.record({
    id,
    tool: fc.constantFrom(...STROKE_TOOLS),
    points: fc
      .array(fc.tuple(position, position), { minLength: 1, maxLength: 6 })
      .map((points): readonly number[] => points.flat()),
    color: fc.constantFrom(...Object.values(INKS)),
    width: fc.integer({ min: 1, max: 32 }),
    opacity: fc.integer({ min: 10, max: 100 }),
    tip: fc.constantFrom(...STROKE_TIPS)
  }),
  { selector: (stroke) => stroke.id, maxLength: 5 }
)
const notes = fc.uniqueArray(fc.record({ id, x: position, y: position, text: fc.string({ unit: 'binary' }) }), {
  selector: (note) => note.id,
  maxLength: 5
})
const boards = fc.record({ strokes, notes })

const textOf = (...args: Parameters<typeof whiteboardText>): string => {
  const written = whiteboardText(...args)
  if ('reason' in written) throw new Error(written.reason)
  return written.text
}

describe('Whiteboard als .canvas', () => {
  it('was geschrieben ist, liest sich wieder so, auch in eine vorhandene Datei', async () => {
    await fc.assert(
      fc.property(boards, boards, (first, second) => {
        const text = textOf(first)
        expect(readWhiteboard(text)).toEqual({ board: first })
        expect(readWhiteboard(textOf(second, { current: text }))).toEqual({ board: second })
      }),
      params
    )
  })

  it('irgendein Text ergibt einen Wert oder einen Grund, auch beim Schreiben darüber', async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.json(), fc.string({ unit: 'binary' })), (text) => {
        expect(['not-a-whiteboard', 'newer-version', 'too-large', undefined]).toContain(
          (readWhiteboard(text) as { reason?: string }).reason
        )
        expect(whiteboardText({ strokes: [], notes: [] }, { current: text })).toHaveProperty('text')
      }),
      params
    )
  })

  it('was sich als Strich liest, nimmt der Vertrag an, und Speichern lässt die Datei gleich', async () => {
    const wild = fc.oneof(fc.jsonValue(), fc.double({ noNaN: true, noDefaultInfinity: true }), fc.constant('#abc'))
    const entry = fc.record(
      {
        id: fc.oneof(id, fc.string()),
        points: fc.oneof(fc.array(fc.double({ noNaN: true, min: -2e7, max: 2e7 })), wild),
        tool: fc.oneof(fc.constantFrom(...STROKE_TOOLS), wild),
        color: wild,
        width: wild,
        opacity: wild,
        tip: fc.oneof(fc.constantFrom(...STROKE_TIPS), wild)
      },
      { requiredKeys: ['id', 'points'] }
    )
    await fc.assert(
      fc.property(fc.array(entry, { maxLength: 5 }), (entries) => {
        const text = JSON.stringify({ nodes: [], edges: [], metadata: { minimap: { version: 1, strokes: entries } } })
        const read = readWhiteboard(text)
        if ('reason' in read) throw new Error(read.reason)
        expect(v.is(boardSchema, read.board)).toBe(true)
        expect(textOf(read.board, { current: text })).toBe(text)
      }),
      params
    )
  })
})
