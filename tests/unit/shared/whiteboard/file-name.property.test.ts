/** Eigenschaft der Namen von Whiteboard-Dateien (app-whiteboards/06). Fester `seed`: Jeder Lauf prüft dieselben Fälle. */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { countedName, isWhiteboardName, nameFromTitle } from '@src/shared/whiteboard/file-name'

const params = { seed: 338, numRuns: 500 }

/** Titel aus Bruchstücken, die Windows verbietet oder reserviert, und beliebigen Zeichen. */
const title = fc
  .array(
    fc.oneof(fc.string({ unit: 'binary', maxLength: 40 }), fc.constantFrom('con', 'nul', '.', ' ', ':', '/', '😀')),
    {
      maxLength: 8
    }
  )
  .map((parts) => parts.join(''))

describe('Namen der Whiteboard-Dateien', () => {
  it('jeder Titel ergibt einen gültigen Namen, auch gezählt', async () => {
    await fc.assert(
      fc.property(title, fc.integer({ min: 1, max: 1000 }), (from, count) => {
        expect(isWhiteboardName(countedName(nameFromTitle(from), count))).toBe(true)
      }),
      params
    )
  })
})
