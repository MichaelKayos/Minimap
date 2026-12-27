import { describe, expect, it } from 'vitest'
import { foldedPath, isInFolder, samePath } from '@src/shared/whiteboard/path-match'

const composed = 'Entwürfe'.normalize('NFC')
const decomposed = 'entwürfe'.normalize('NFD')

describe('Pfade der Whiteboards vergleichen', () => {
  it('Groß und klein und die Zerlegung der Umlaute zählen nicht', () => {
    expect(composed.toLowerCase()).not.toBe(decomposed)
    expect(foldedPath(composed)).toBe(foldedPath(decomposed))
    expect(samePath(`${composed}/A.canvas`, `${decomposed}/a.canvas`)).toBe(true)
    expect(samePath('a.canvas', 'b.canvas')).toBe(false)
  })

  it('in einem Ordner liegt, was tiefer liegt, nicht er selbst oder ein gleicher Anfang', () => {
    expect(isInFolder(composed, `${decomposed}/tief/a.canvas`)).toBe(true)
    expect(isInFolder('a', 'a')).toBe(false)
    expect(isInFolder('a', 'ab/c.canvas')).toBe(false)
  })
})
