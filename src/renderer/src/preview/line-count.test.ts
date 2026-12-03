import { describe, expect, it } from 'vitest'
import { lineCount } from './line-count'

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
