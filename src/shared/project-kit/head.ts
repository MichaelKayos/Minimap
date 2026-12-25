/**
 * Die erste Zeile des Projekt-Kits `.minimap/kit.mjs` (geteilte-domaene/10, ADR 0055): Marker, Fassung und Prüfsumme.
 * Der Bau schreibt sie, der Befehl `version` liest sie; an ihr erkennt auch die App eine eigene Datei. Rein, ohne
 * Importe: Node lädt die Datei beim Bau direkt. Den SHA-256 rechnet der Aufrufer.
 */

/**
 * Die Fassung des Kits. Sie steigt mit jeder Änderung an Befehlen oder Ausgabe, sobald eine Fassung in Projekten liegen
 * kann.
 */
export const KIT_VERSION = 1

/** Wo das Kit im Projekt liegt. */
export const KIT_FILE = '.minimap/kit.mjs'

const MARKER = '// Minimap Projekt-Kit'
const HEAD = new RegExp(`^${MARKER} · Fassung (\\d+) · SHA-256 ab Zeile 2: ([0-9a-f]{64})$`)

/** Die erste Zeile zu einer Fassung und der Prüfsumme des übrigen Texts. */
export const kitHeadLine = (version: number, checksum: string): string =>
  `${MARKER} · Fassung ${version} · SHA-256 ab Zeile 2: ${checksum}`

/**
 * Was der Kopf einer Datei nennt, und `content`, der Text ab Zeile 2, über den die Prüfsumme geht; `undefined`
 * ohne den Marker. Windows-Zeilenenden (Git mit `autocrlf`) zählen nicht als Änderung.
 */
export function readKitHead(text: string): { version: number; checksum: string; content: string } | undefined {
  const lf = text.replace(/\r\n/g, '\n')
  const end = lf.indexOf('\n')
  const [, version, checksum] = HEAD.exec(lf.slice(0, end < 0 ? undefined : end)) ?? []
  if (version === undefined || checksum === undefined) return undefined
  return { version: Number(version), checksum, content: end < 0 ? '' : lf.slice(end + 1) }
}
