/** Zeilen für die Ausgabe. Kopfdaten in YAML dürfen Umbrüche tragen; in einer Liste täuschten sie weitere Zeilen vor. */

const oneLine = (text: string): string => text.replace(/\s+/gu, ' ').trim()

/** Eine Überschrift. */
export const heading = (level: 1 | 2, text: string): string => `${'#'.repeat(level)} ${oneLine(text)}`

/** Eine Listenzeile aus Teilen; leere fallen weg. */
export const listLine = (...parts: (string | null | undefined | false)[]): string =>
  `- ${parts.flatMap((part) => (part ? oneLine(part) || [] : [])).join(' · ')}`

/** Bricht einen Satz an Wortgrenzen auf Zeilen von höchstens 80 Zeichen, jede um `indent` eingerückt. */
export function wrapped(text: string, indent = ''): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`
    if (lines.length && longer.length <= 80) lines[lines.length - 1] = longer
    else lines.push(indent + word)
  }
  return lines
}

/** Meint die Angabe diesen angezeigten Namen? Groß und klein zählt nicht. */
export const isNamed = (title: string, asked: string): boolean => title.toLowerCase() === asked.toLowerCase()
