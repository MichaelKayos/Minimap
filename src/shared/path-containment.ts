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

/**
 * Faltet nur A bis Z (architecture/56). NTFS vergleicht mit seiner eigenen
 * Großbuchstaben-Tabelle, nicht mit Unicode: `toLowerCase` machte etwa `K`
 * (U+212A, Kelvin) und `k` oder `ẞ` und `ß` gleich, NTFS nicht. Nur ASCII zu
 * falten irrt nur in die sichere Richtung: `Ä` und `ä` gelten hier als zwei
 * Ordner, für NTFS als einer.
 */
const foldAscii = (text: string): string => text.replace(/[A-Z]/g, (letter) => letter.toLowerCase())

/**
 * Namen, die Win32 beim Öffnen anders liest als hier: `:` (ein Datenstrom am
 * Namen davor) und ein Punkt oder Leerzeichen am Ende (fällt weg, `.. ` kann
 * zu `..` werden). Solche Pfade liegen nirgends drin.
 */
const AMBIGUOUS_SEGMENT = /:|[ .]$/

function windowsPath(root: string, rest: string): ParsedPath | undefined {
  const segments = resolveSegments(rest.split('\\'))
  return segments.some((segment) => AMBIGUOUS_SEGMENT.test(segment)) ? undefined : { root, segments }
}

function parseWindows(path: string): ParsedPath | undefined {
  let text = foldAscii(path.replaceAll('/', '\\'))
  // `\\?\` schaltet nur die Längengrenze ab, der Pfad bleibt derselbe.
  if (text.startsWith('\\\\?\\unc\\')) text = `\\\\${text.slice('\\\\?\\unc\\'.length)}`
  else if (text.startsWith('\\\\?\\')) text = text.slice('\\\\?\\'.length)
  if (/^[a-z]:\\/.test(text)) return windowsPath(text.slice(0, 2), text.slice(3))
  // Ein Laufwerk ohne Buchstaben (`\\?\Volume{…}\`): dieselbe Kennung ist dasselbe Laufwerk.
  const volume = /^volume\{[0-9a-f-]+\}(?:\\|$)/.exec(text)?.[0]
  if (volume !== undefined) return windowsPath(volume.replace(/\\$/, ''), text.slice(volume.length))
  const unc = /^\\\\([^\\]+)\\([^\\]+)(?:\\|$)/.exec(text)
  const [whole, server, share] = unc ?? []
  if (whole !== undefined && server !== undefined && share !== undefined && server !== '?' && server !== '.') {
    return windowsPath(`\\\\${server}\\${share}`, text.slice(whole.length))
  }
  // Relativ, nur relativ zum Laufwerk (`c:ordner`, `c:`) oder ein Gerätepfad
  // (`\\.\`): ohne Prozess und Dateisystem nicht zu klären.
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
 * Systems: posix exakt, macOS mit NFC, Windows mit A bis Z ohne Groß-/
 * Kleinschreibung, mit `/` und `\`, Laufwerk, UNC, `\\?\` und
 * `\\?\Volume{…}`. Für kanonische, absolute Pfade (etwa aus `realpath`);
 * relative Pfade liegen nirgends drin.
 *
 * Was nicht ohne Dateisystem geht, gilt als draußen: ein Laufwerk ohne
 * Buchstaben gegen eines mit, Kurznamen (8.3; `realpath` liefert die langen).
 * Ein Ordner, in dem Windows Groß- und Kleinschreibung unterscheidet
 * (`fsutil file setCaseSensitiveInfo`), wird nicht erkannt: Dort gelten `Env`
 * und `env` hier als derselbe Ordner. macOS bleibt exakt in der Schreibung,
 * auch wenn APFS meist nicht unterscheidet: Das irrt nur in die sichere Richtung.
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
 * NFC auf jedem System. Unter macOS zählt auch die Schreibung von A bis Z
 * nicht (architecture/56): APFS unterscheidet sie meist nicht, und eine Session in
 * `~/Projekte/app`, gestartet als `~/projekte/app`, soll nicht fehlen. Keine
 * Sicherheitsprüfung, dafür `containsPath`.
 */
export function cwdMatches(environment: string, cwd: string, platform: PathPlatform): boolean {
  const lenient = (path: string): string => {
    const text = path.normalize('NFC')
    return platform === 'darwin' ? foldAscii(text) : text
  }
  return containsPath(lenient(environment), lenient(cwd), platform)
}

/**
 * Derselbe Ordner nach den Regeln von `cwdMatches`, in beide Richtungen: für
 * Ordner, die Git, das Gedächtnis oder die Seite verschieden schreiben (Worktrees,
 * worktree-management/08). Keine Sicherheitsprüfung, dafür `containsPath`.
 */
export function sameFolder(a: string, b: string, platform: PathPlatform): boolean {
  return cwdMatches(a, b, platform) && cwdMatches(b, a, platform)
}

/**
 * Derselbe Pfad nach den strengen Regeln von `containsPath`, in beide Richtungen: für eine Sicherheitsprüfung auf
 * Gleichheit (der Entwicklungsordner ist genau der Ordner einer Erweiterung, erweiterungen/13). Anders als
 * `sameFolder` nicht nachsichtig.
 */
export function samePath(a: string, b: string, platform: PathPlatform): boolean {
  return containsPath(a, b, platform) && containsPath(b, a, platform)
}

/**
 * Ein Ordner als Schlüssel in den App-Daten (Gedächtnis der Worktrees,
 * Zustimmung zur Vorbereitung): unter Windows ohne Groß und klein und mit `/`,
 * wie Git ihn nennt; sonst wie er ist.
 */
export function folderKey(path: string, platform: PathPlatform): string {
  return platform === 'win32' ? path.replaceAll('\\', '/').toLowerCase() : path
}

/**
 * Ein relativer Pfad, wie Git oder die Seite ihn nennt, der im Ordner bleibt:
 * nicht leer, kein Laufwerk, keine Wurzel, kein `..` und kein `.` als Teil, mit
 * `/` oder `\`. Rein, ohne Dateisystem; gegen Verweise hilft erst `containsPath`
 * auf den echten Pfaden.
 */
export function isRelativeInside(path: string): boolean {
  if (path === '' || /^([a-z]:|[\\/])/i.test(path)) return false
  return !path.split(/[\\/]/).some((part) => part === '..' || part === '.')
}

/**
 * Der Eintrag zu `candidate`, relativ zu `root` und mit `/`, in der
 * Schreibweise von `candidate` (`.` und `..` aufgelöst); `''` für `root`
 * selbst. `undefined`, wenn `candidate` nicht darin liegt (`containsPath`).
 */
export function entryInside(root: string, candidate: string, platform: PathPlatform): string | undefined {
  if (!containsPath(root, candidate, platform)) return undefined
  const outer = parse(root, platform)
  const inner = parse(candidate, platform)
  if (!outer || !inner) return undefined
  const count = inner.segments.length - outer.segments.length
  if (count === 0) return ''
  // Unter Windows sind die Teile gefaltet: die letzten `count` Teile des Pfads, wie er dasteht.
  const segments = platform === 'win32' ? resolveSegments(candidate.replaceAll('/', '\\').split('\\')) : inner.segments
  return segments.slice(-count).join('/')
}
