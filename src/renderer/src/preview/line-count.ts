/**
 * Wie viele Zeilen ein Text hat, so wie die Vorschau sie nummeriert. Nach dem
 * letzten Zeilenumbruch beginnt keine neue Zeile.
 */
export function lineCount(text: string): number {
  if (!text) return 0
  let count = 1
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) count++
  return text.endsWith('\n') ? count - 1 : count
}

/** Wie viele Stellen die längste Zeilennummer hat. */
export const lineDigits = (text: string): number => String(lineCount(text)).length

/**
 * So viele Zeilen braucht ein Textfeld für den Text: Nach einem Zeilenumbruch am
 * Ende steht die Schreibmarke noch in einer leeren Zeile.
 */
export const editorLines = (text: string): number =>
  Math.max(1, lineCount(text) + (text.endsWith('\n') ? 1 : 0))

/** Die Länge der längsten Zeile in Zeichen, ein Tabulator als vier. */
export function longestLine(text: string): number {
  let longest = 0
  for (const line of text.split('\n')) {
    const tabs = line.split('\t').length - 1
    longest = Math.max(longest, line.length + tabs * 3)
  }
  return longest
}
