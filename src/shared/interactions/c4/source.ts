/**
 * Ein Beleg `pfad:zeile`: eine Datei irgendwo im Projekt, vom Projektordner aus mit `/` geschrieben. Abgewiesen sind
 * absolute Pfade, Laufwerke und Adressen (`:` im Pfad), Rückstriche und `..`; ein Beleg zeigt nie aus dem Projekt hinaus.
 */
const PATH = /^[^/\\:\p{Cc}][^\\:\p{Cc}]*$/u
const LINE = /^[1-9]\d*$/

/** Ein Pfad im Projekt; ein Ordner darf mit `/` enden. */
export const isProjectPath = (path: string): boolean => PATH.test(path) && !path.split('/').includes('..')

/** `pfad:zeile` in Pfad und Zeile; `undefined`, wenn es kein Beleg im Projekt ist. */
export function sourceOf(source: string): { path: string; line: number } | undefined {
  const at = source.lastIndexOf(':')
  const [path, line] = [source.slice(0, Math.max(at, 0)), source.slice(at + 1)]
  return isProjectPath(path) && !path.endsWith('/') && LINE.test(line) ? { path, line: Number(line) } : undefined
}
