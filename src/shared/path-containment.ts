/**
 * Liegt ein Pfad in einem Ordner? Rein, ohne Dateisystem: Die Plattform kommt
 * als Parameter, damit dieselben Regeln (und dieselbe Tabelle in
 * `fixtures/path-containment/path-containment.json`) auch ohne Node gelten.
 *
 * `containsPath` ist die Sicherheitsprüfung, `cwdMatches` der nachsichtige
 * Abgleich des Arbeitsordners einer Session mit einer Umgebung.
 */

/** Wie ein System Pfade vergleicht. `posix` steht für Linux. */
export type PathPlatform = 'posix' | 'darwin' | 'win32'

/** Die Pfadregeln für eine Kennung wie `process.platform`. */
export function pathPlatformFor(id: string): PathPlatform {
  if (id === 'win32') return 'win32'
  if (id === 'darwin') return 'darwin'
  return 'posix'
}

interface ParsedPath {
  /** `/` unter posix und macOS, sonst Laufwerk (`c:`) oder UNC-Freigabe (`\\server\share`). */
  root: string
  segments: string[]
}

/** `.` fällt weg, `..` geht einen Ordner zurück, nie über die Wurzel hinaus. */
function resolveSegments(parts: string[]): string[] {
  const segments: string[] = []
  for (const part of parts) {
    if (part === '' || part === '.') continue
    if (part === '..') segments.pop()
    else segments.push(part)
  }
  return segments
}

function parseWindows(path: string): ParsedPath | undefined {
  let text = path.replaceAll('/', '\\').toLowerCase()
  // `\\?\` schaltet nur die Längengrenze ab, der Pfad bleibt derselbe.
  if (text.startsWith('\\\\?\\unc\\')) text = `\\\\${text.slice('\\\\?\\unc\\'.length)}`
  else if (text.startsWith('\\\\?\\')) text = text.slice('\\\\?\\'.length)
  if (/^[a-z]:\\/.test(text)) {
    return { root: text.slice(0, 2), segments: resolveSegments(text.slice(3).split('\\')) }
  }
  const unc = /^\\\\([^\\]+)\\([^\\]+)(?:\\|$)/.exec(text)
  const [whole, server, share] = unc ?? []
  if (whole !== undefined && server !== undefined && share !== undefined && server !== '?' && server !== '.') {
    return {
      root: `\\\\${server}\\${share}`,
      segments: resolveSegments(text.slice(whole.length).split('\\'))
    }
  }
  // Relativ oder nur relativ zum Laufwerk (`c:ordner`): ohne Prozess nicht zu klären.
  return undefined
}

function parse(path: string, platform: PathPlatform): ParsedPath | undefined {
  if (platform === 'win32') return parseWindows(path)
  // macOS (APFS, HFS+) behandelt NFC und NFD als denselben Namen, Linux nicht.
  const text = platform === 'darwin' ? path.normalize('NFC') : path
  if (!text.startsWith('/')) return undefined
  return { root: '/', segments: resolveSegments(text.split('/')) }
}

/**
 * Ob `candidate` gleich `root` ist oder darin liegt, nach den Regeln des
 * Systems: posix exakt, macOS mit NFC, Windows ohne Groß-/Kleinschreibung,
 * mit `/` und `\`, Laufwerk, UNC und `\\?\`. Für kanonische, absolute Pfade
 * (etwa aus `realpath`); relative Pfade liegen nirgends drin.
 */
export function containsPath(root: string, candidate: string, platform: PathPlatform): boolean {
  const outer = parse(root, platform)
  const inner = parse(candidate, platform)
  if (!outer || !inner || outer.root !== inner.root) return false
  if (inner.segments.length < outer.segments.length) return false
  return outer.segments.every((segment, index) => inner.segments[index] === segment)
}

/**
 * Ob der Arbeitsordner einer Session zur Umgebung gehört. Nachsichtig: Das
 * Agent SDK liefert Pfade in NFC, die Festplatte nicht unbedingt, darum gilt
 * NFC auf jedem System. Keine Sicherheitsprüfung, dafür `containsPath`.
 */
export function cwdMatches(environment: string, cwd: string, platform: PathPlatform): boolean {
  return containsPath(environment.normalize('NFC'), cwd.normalize('NFC'), platform)
}
