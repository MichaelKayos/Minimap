import { describe, expect, it } from 'vitest'
import { editorLines, lineCount, longestLine } from '../../../../../src/renderer/src/preview/line-count'

describe('lineCount', () => {
  it.each([
    ['', 0],
    ['eins', 1],
    ['eins\n', 1],
    ['eins\nzwei', 2],
    ['eins\nzwei\n', 2],
    ['eins\r\nzwei\r\n', 2],
    ['\n', 1],
    ['eins\n\n', 2]
  ])('zählt %j als %i Zeilen', (text, count) => {
    expect(lineCount(text)).toBe(count)
  })
})

describe('editorLines', () => {
  it.each([
    ['', 1],
    ['eins', 1],
    ['eins\n', 2],
    ['eins\nzwei', 2],
    ['\n', 2]
  ])('braucht für %j %i Zeilen im Textfeld', (text, count) => {
    expect(editorLines(text)).toBe(count)
  })
})

describe('longestLine', () => {
  it('nimmt die längste Zeile und zählt einen Tabulator als vier Zeichen', () => {
    expect(longestLine('')).toBe(0)
    expect(longestLine('ab\nabcde\nabc')).toBe(5)
    expect(longestLine('\tab')).toBe(6)
  })
})
