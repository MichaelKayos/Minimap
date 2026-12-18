/**
 * Ein Dateipfad aus dem Terminal als Eintrag der Umgebung (terminal/59):
 * relativ zuerst gegen den Arbeitsordner der Session, sonst gegen die Wurzel
 * (in einem Worktree von Claude Code gegen den Worktree);
 * absolut nur, wenn er in der Umgebung liegt. Ob die Datei existiert, fragt
 * der Aufrufer den Hauptprozess.
 */
import * as v from 'valibot'
import type { EntryPath } from '../brands'
import { filledEntry } from '../contract/values'
import { containsPath, entryInside, type PathPlatform } from '../path-containment'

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
 * Pfade meinen vielleicht nicht die Dateien der Umgebung. `scope`: wo ein
 * relativer Pfad bleiben muss, der Worktree oder die Umgebung.
 */
function basesOf({ root, cwd, platform }: PathContext): { bases: string[]; scope: string } {
  const inside = cwd === undefined ? undefined : entryInside(root, cwd, platform)
  if (cwd === undefined || inside === undefined) return { bases: [], scope: root }
  const worktree = claudeWorktreeOf(inside)
  const scope = worktree === undefined ? root : `${root}/${worktree}`
  return { bases: [cwd, scope], scope }
}

/**
 * Die Einträge der Umgebung, die `path` meinen kann, in der Reihenfolge, in
 * der sie gelten: Der erste, der eine Datei ist, ist es. Leer, wenn der Pfad
 * aus der Umgebung hinausführt (auch über `..`). `/` und `\` trennen auf jedem System.
 */
export function entriesOf(path: string, context: PathContext): EntryPath[] {
  const slashed = path.replaceAll('\\', '/')
  const absolute = ABSOLUTE.test(slashed)
  const { bases, scope } = absolute ? { bases: [], scope: context.root } : basesOf(context)
  // Ein relativer Pfad bleibt im Worktree, auch über `..`; sonst in der Umgebung.
  const full = absolute ? [slashed] : bases.map((base) => `${base}/${slashed}`)
  const inScope = full.filter((candidate) => containsPath(scope, candidate, context.platform))
  const entries = inScope.flatMap((candidate) => entryInside(context.root, candidate, context.platform) || [])
  // Text aus dem Terminal ist fremd: die Marke über das Schema des Vertrags (architecture/103).
  return [...new Set(entries)].flatMap((entry) => {
    const parsed = v.safeParse(filledEntry, entry)
    return parsed.success ? [parsed.output] : []
  })
}

/**
 * Die Pfade hinter einer Adresse `file://`, ohne Prozentzeichen; leer, wenn
 * es keine ist. Ein Rechnername (`ls --hyperlink` schreibt ihn hinein) zählt
 * nicht: zuerst der Pfad ohne ihn, unter Windows danach als Freigabe
 * `//rechner/pfad` (`\\rechner\freigabe`). Welcher in der Umgebung liegt, prüft `entriesOf`.
 */
export function pathsOfFileUri(uri: string, platform: PathPlatform): string[] {
  try {
    const url = new URL(uri)
    if (url.protocol !== 'file:') return []
    const path = decodeURIComponent(url.pathname)
    // `file:///C:/app` hat den Pfad `/C:/app`.
    const local = /^\/[a-z]:\//i.test(path) ? path.slice(1) : path
    const remote = url.hostname && url.hostname !== 'localhost' && platform === 'win32'
    return remote ? [local, `//${url.hostname}${path}`] : [local]
  } catch {
    // Keine gültige Adresse oder kaputte Prozentzeichen: kein Pfad.
    return []
  }
}

/** Der Eintrag der Umgebung hinter einer Adresse `file://`, ob es ihn gibt, klärt der Aufrufer. */
export function entryOfFileUri(uri: string, context: PathContext): EntryPath | undefined {
  return pathsOfFileUri(uri, context.platform).flatMap((path) => entriesOf(path, context))[0]
}
