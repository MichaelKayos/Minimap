/**
 * Kopierte Dateien als Text fürs Terminal, wie beim Ziehen in ein Terminal:
 * Pfade mit Leerzeichen in Anführungszeichen, dahinter ein Leerzeichen.
 */
export function pathsAsText(paths: readonly string[]): string {
  return paths.map((path) => (/\s/.test(path) ? `"${path}"` : path)).join(' ') + ' '
}
