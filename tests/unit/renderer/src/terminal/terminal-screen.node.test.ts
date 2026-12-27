import type { Terminal } from '@xterm/xterm'
import { describe, expect, it } from 'vitest'
import { screenLines, screenOf } from '@src/renderer/src/terminal/terminal-screen'

/** Eine Zelle: Zeichen, Breite (0: zweite Hälfte eines breiten Zeichens) und ob sie gedimmt ist. */
type FakeCell = [chars: string, width?: number, dim?: boolean]

/** Ein xterm.js-Puffer, nur so weit, wie `screenOf` und `screenLines` ihn lesen. */
function fakeTerminal(lines: (FakeCell[] | undefined)[], view: { rows: number; baseY: number }): Terminal {
  const line = (cells: FakeCell[]) => ({
    length: cells.length,
    getCell: (column: number) => {
      const cell = cells[column]
      return cell && { getChars: () => cell[0], getWidth: () => cell[1] ?? 1, isDim: () => (cell[2] ? 1 : 0) }
    },
    translateToString: () => cells.map(([chars]) => chars).join('')
  })
  const buffer = {
    length: lines.length,
    baseY: view.baseY,
    cursorX: 2,
    cursorY: 1,
    getLine: (row: number) => {
      const cells = lines[row]
      return cells && line(cells)
    }
  }
  return { rows: view.rows, buffer: { active: buffer } } as unknown as Terminal
}

describe('screenOf', () => {
  it('liest den sichtbaren Teil ohne Verlauf, mit gedimmten Zellen als Leerraum', () => {
    const terminal = fakeTerminal([[['v']], [['a'], ['b', 1, true], ['c'], [' ']], [['日'], ['', 0], ['']]], {
      rows: 3,
      baseY: 1
    })
    expect(screenOf(terminal)).toEqual({
      rows: [
        { text: 'abc', solid: 'a c' },
        { text: '日', solid: '日' },
        { text: '', solid: '' }
      ],
      cursorRow: 1,
      cursorColumn: 2
    })
  })
})

describe('screenLines', () => {
  it('nimmt die nicht leeren Zeilen samt Verlauf, ohne Rand', () => {
    const terminal = fakeTerminal([[[' '], ['x'], [' ']], [[' ']], undefined, [['y']]], { rows: 2, baseY: 2 })
    expect(screenLines(terminal)).toEqual(['x', 'y'])
  })
})
