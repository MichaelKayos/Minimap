/** Der Kern einer Antwort: ihre erste Zeile ohne Auszeichnung, für den Knoten der Mindmap und die Stelle einer Abzweigung. */
export function gistOfText(text: string): string | undefined {
  const line = text.split('\n').find((part) => part.trim())
  return line?.replaceAll(/[*_`]+|^\s*(?:#+|[-+>])\s+/g, '').trim() || undefined
}
