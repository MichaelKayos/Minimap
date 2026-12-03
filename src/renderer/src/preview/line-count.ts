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
