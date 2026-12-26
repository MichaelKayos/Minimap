import type { RemoteFrame } from '../../../../shared/remote'

/** Eine Zeile des Bildschirms; mit `cursor` geteilt an der Schreibmarke. */
interface ScreenLine {
  before: string
  cursor?: string
  after: string
}

export function screenLines({ lines, row, column }: RemoteFrame): ScreenLine[] {
  return lines.map((line, index) => {
    if (index !== row) return { before: line, after: '' }
    // Nach Zeichen statt UTF-16-Einheiten, damit die Marke kein Emoji zerteilt.
    const chars = Array.from(line.padEnd(column + 1))
    return {
      before: chars.slice(0, column).join(''),
      cursor: chars[column] ?? ' ',
      after: chars.slice(column + 1).join('')
    }
  })
}
