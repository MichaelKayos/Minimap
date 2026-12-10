/**
 * Ein Dateipfad aus dem Terminal als Eintrag der Umgebung (terminal/55):
 * relativ zuerst gegen den Arbeitsordner der Session, sonst gegen die Wurzel
 * (in einem Worktree von Claude Code gegen den Worktree);
 * absolut nur, wenn er in der Umgebung liegt. Ob die Datei existiert, fragt
 * der Aufrufer den Hauptprozess.
 */
import { entryPath, type EntryPath } from '../brands'
import { entryInside, type PathPlatform } from '../path-containment'

/** Wogegen ein Pfad aufgelöst wird. */
export interface PathContext {
  /** Die Wurzel der Umgebung. */
  root: string
  /** Der Arbeitsordner der Session, absolut; unbekannt: nur absolute Pfade. */
  cwd?: string | undefined
  platform: PathPlatform
}

/**
 * `/` am Anfang oder ein Laufwerk: ein Pfad, der nicht von einem Ordner
 * abhängt. Geprüft wird nach dem Ersetzen von `\` durch `/`, darum zählt
 * `\\server\share` als `//server/share` mit.
 */
const ABSOLUTE = /^(?:\/|[a-z]:\/)/i

/** Die Ordner `.claude/worktrees/<name>`, in denen Claude Code seine Worktrees anlegt. */
const CLAUDE_WORKTREE = [/^\.claude$/i, /^worktrees$/i]

/**
 * Der Eintrag des Worktrees von Claude Code (`.claude/worktrees/<name>`), in
 * dem der Eintrag `cwd` liegt; sonst `undefined`. Groß und klein zählen
 * nicht: Ein falscher Treffer verbietet nur die Wurzel als Rückfall.
 */
function claudeWorktreeOf(cwd: string): string | undefined {
  const parts = cwd.split('/')
  const isWorktree = parts.length >= 3 && CLAUDE_WORKTREE.every((pattern, index) => pattern.test(parts[index] ?? ''))
  return isWorktree ? parts.slice(0, 3).join('/') : undefined
}

/**
 * Wogegen ein relativer Pfad gilt, in dieser Reihenfolge: der Arbeitsordner,
 * dann die Wurzel. In einem Worktree von Claude Code (in der Umgebung unter
 * `.claude/worktrees/<name>`) statt der Wurzel der Worktree: Die Wurzel hätte
 * eine andere Fassung derselben Datei. Liegt der Arbeitsordner außerhalb der
 * Umgebung (ein Worktree daneben) oder ist er unbekannt, gegen nichts: Seine
 * Pfade meinen vielleicht nicht die Dateien der Umgebung.
 */
function basesOf({ root, cwd, platform }: PathContext): string[] {
  const inside = cwd === undefined ? undefined : entryInside(root, cwd, platform)
  if (cwd === undefined || inside === undefined) return []
  const worktree = claudeWorktreeOf(inside)
  return [cwd, worktree === undefined ? root : `${root}/${worktree}`]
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
