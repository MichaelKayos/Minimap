/**
 * Links im Terminal (A2). Mit `FORCE_HYPERLINK=1` gibt Claude Code Links als
 * OSC 8 aus: Der sichtbare Text muss dann nicht das Ziel sein.
 */

/**
 * Nennt der sichtbare Text dasselbe Ziel wie der Link? Dann öffnet ein Klick
 * ohne Rückfrage. Ein fehlendes `https://` vor dem Text und ein `/` am Ende
 * zählen nicht als Unterschied.
 */
export function linkNamesTarget(text: string, uri: string): boolean {
  const shown = text.trim()
  if (!shown) return false
  const bare = (address: string): string => address.replace(/\/+$/, '')
  return [shown, `https://${shown}`, `http://${shown}`].some((candidate) => bare(candidate) === bare(uri))
}

/**
 * Wohin ein Link des Programms (OSC 8) führt: ins Web (`http`, `https`), zu
 * einer Datei (`file`, terminal/59), in die App selbst (`minimap:`, etwa eine
 * Interaktion, agent-driven-interactions/34) oder woandershin; das öffnet die App nicht.
 */
export function linkKindOf(uri: string): 'web' | 'file' | 'internal' | 'other' {
  if (/^https?:\/\//i.test(uri)) return 'web'
  if (/^minimap:/i.test(uri)) return 'internal'
  return /^file:/i.test(uri) ? 'file' : 'other'
}

/**
 * Was ein Klick auf einen Link des Programms (OSC 8) tut: Eine Datei öffnet in der App
 * (`file`), einen Verweis in die App prüft die zuständige Erweiterung (`internal`); ein
 * Web-Link, dessen Text sein Ziel nennt, öffnet im Browser (`open`), nennt der Text ein anderes,
 * fragt die App mit der vollen Adresse (`ask`, A2); jede andere Adresse, etwa `mailto:`, tut nichts.
 * Den Text liest es nur für Web-Links.
 */
export function linkActivation(
  uri: string,
  text: () => string
): { kind: 'file' } | { kind: 'internal' } | { kind: 'open' } | { kind: 'ask'; text: string } | { kind: 'none' } {
  const kind = linkKindOf(uri)
  if (kind === 'file' || kind === 'internal') return { kind }
  if (kind !== 'web') return { kind: 'none' }
  const shown = text()
  return linkNamesTarget(shown, uri) ? { kind: 'open' } : { kind: 'ask', text: shown }
}

/** Das Ziel an der Maus: nur Web-Links nennen es; ein Dateilink und jede andere Adresse zeigen keinen Tooltip. */
export function linkTipAt(uri: string, x: number, y: number): { uri: string; x: number; y: number } | undefined {
  return linkKindOf(uri) === 'web' ? { uri, x, y } : undefined
}

/** Das, was ein Bereich im Puffer zeigt. Spalten und Zeilen zählen ab 1, das Ende gehört dazu. */
interface TextRange {
  start: { x: number; y: number }
  end: { x: number; y: number }
}

interface LineReader {
  getLine(y: number): { translateToString(trimRight?: boolean, start?: number, end?: number): string } | undefined
}

export function textInRange(buffer: LineReader, range: TextRange): string {
  const parts: string[] = []
  for (let y = range.start.y; y <= range.end.y; y++) {
    const line = buffer.getLine(y - 1)
    if (!line) continue
    const start = y === range.start.y ? range.start.x - 1 : 0
    const end = y === range.end.y ? range.end.x : undefined
    parts.push(line.translateToString(false, start, end))
  }
  return parts.join('')
}
