/**
 * Ein Dateipfad aus dem Terminal als Eintrag der Umgebung (terminal/55):
 * relativ zuerst gegen den Arbeitsordner der Session, sonst gegen die Wurzel;
 * absolut nur, wenn er in der Umgebung liegt. Ob die Datei existiert, fragt
 * der Aufrufer den Hauptprozess.
 */
import { entryPath, type EntryPath } from '../../../shared/brands'
import { containsPath, entryInside, type PathPlatform } from '../../../shared/path-containment'

/** Wogegen ein Pfad aufgelöst wird. */
export interface PathContext {
  /** Die Wurzel der Umgebung. */
  root: string
  /** Der Arbeitsordner der Session, absolut; unbekannt: nur absolute Pfade. */
  cwd?: string | undefined
  platform: PathPlatform
}

/** `/` am Anfang, ein Laufwerk oder `\\server`: ein Pfad, der nicht von einem Ordner abhängt. */
const ABSOLUTE = /^(?:\/|[a-z]:\/)/i

/**
 * Wogegen ein relativer Pfad gilt, in dieser Reihenfolge. Liegt der
 * Arbeitsordner außerhalb der Umgebung (eine Session im Worktree) oder ist er
 * unbekannt, gegen nichts: Seine Pfade meinen vielleicht nicht die Dateien der Umgebung.
 */
function basesOf({ root, cwd, platform }: PathContext): string[] {
  return cwd !== undefined && containsPath(root, cwd, platform) ? [cwd, root] : []
}

/**
 * Die Einträge der Umgebung, die `path` meinen kann, in der Reihenfolge, in
 * der sie gelten: Der erste, der eine Datei ist, ist es. Leer, wenn der Pfad
 * aus der Umgebung hinausführt (auch über `..`). `/` und `\` trennen auf jedem System.
 */
export function entriesOf(path: string, context: PathContext): EntryPath[] {
  const slashed = path.replaceAll('\\', '/')
  const absolute = ABSOLUTE.test(slashed)
  const full = absolute ? [slashed] : basesOf(context).map((base) => `${base}/${slashed}`)
  const entries = full.flatMap((candidate) => entryInside(context.root, candidate, context.platform) || [])
  return [...new Set(entries)].map((entry) => entryPath(entry))
}

/** Der Pfad hinter einer Adresse `file://`, ohne Prozentzeichen; sonst `undefined`. */
export function pathOfFileUri(uri: string): string | undefined {
  try {
    const url = new URL(uri)
    if (url.protocol !== 'file:') return undefined
    const path = decodeURIComponent(url.pathname)
    if (url.hostname && url.hostname !== 'localhost') return `//${url.hostname}${path}`
    // `file:///C:/app` hat den Pfad `/C:/app`.
    return /^\/[a-z]:\//i.test(path) ? path.slice(1) : path
  } catch {
    // Keine gültige Adresse oder kaputte Prozentzeichen: kein Pfad.
    return undefined
  }
}

/** Der Eintrag der Umgebung hinter einer Adresse `file://`, ob es ihn gibt, klärt der Aufrufer. */
export function entryOfFileUri(uri: string, context: PathContext): EntryPath | undefined {
  const path = pathOfFileUri(uri)
  return path === undefined ? undefined : entriesOf(path, context)[0]
}
