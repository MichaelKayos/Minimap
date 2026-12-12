/** Was ein xterm.js gerade zeigt, für die Prüfung im Hauptprozess. */
import type { Terminal } from '@xterm/xterm'
import type { ScreenRow, TerminalScreen } from '../../../shared/terminal'

/** Die nicht leeren Zeilen samt Verlauf, ohne Leerraum am Rand. */
export function screenLines(terminal: Terminal): string[] {
  const buffer = terminal.buffer.active
  return Array.from(
    { length: buffer.length },
    (_, row) => buffer.getLine(row)?.translateToString(true).trim() ?? ''
  ).filter(Boolean)
}

/** Der Bildschirm ohne Verlauf, auch wenn man gerade zurückgescrollt hat. */
export function screenOf(terminal: Terminal): TerminalScreen {
  const buffer = terminal.buffer.active
  const rows = Array.from({ length: terminal.rows }, (_, index): ScreenRow => {
    const line = buffer.getLine(buffer.baseY + index)
    let text = ''
    let solid = ''
    for (let column = 0; line && column < line.length; column += 1) {
      const cell = line.getCell(column)
      // Die zweite Hälfte eines breiten Zeichens.
      if (!cell || cell.getWidth() === 0) continue
      const characters = cell.getChars() || ' '
      text += characters
      solid += cell.isDim() ? ' ' : characters
    }
    return { text: text.trimEnd(), solid: solid.trimEnd() }
  })
  return { rows, cursorRow: buffer.cursorY, cursorColumn: buffer.cursorX }
}
