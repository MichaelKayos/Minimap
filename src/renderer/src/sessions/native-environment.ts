/**
 * Reine Logik des Reiters „Umgebung“ einer nativen Session (native-agent-sessions/57): Listen mit höchstens vier
 * Einträgen, Ordner mit übergeordnetem Pfad, die übrigen Worktrees und die Dateien der Session aus derselben
 * Abfrage wie der Umfang „Session“ der Änderungsprüfung, mit Zeilen aus ihren Abschnitten.
 */
import type { ChangeFile, NativeChangeSet } from '../../../shared/sessions/native-changes'
import type { WorktreeView } from '../../../shared/git/worktrees'
import { cwdMatches, entryInside, type PathPlatform } from '../../../shared/path-containment'
import { splitPath } from '../git-bar/file-rows'
import { folderName } from '../terminal/shell-facts'
import { changeCount } from './native-changes'

/** Die Listen wachsen nicht mit den Einträgen: vier, der Rest hinter „n weitere anzeigen“. */
const LIST_LIMIT = 4

/** Was eine Liste zeigt und wie viele hinter „n weitere anzeigen“ stehen. */
export function limited<T>(items: readonly T[], all: boolean): { shown: readonly T[]; more: number } {
  const more = Math.max(0, items.length - LIST_LIMIT)
  return { shown: all || !more ? items : items.slice(0, LIST_LIMIT), more }
}

/** Name und übergeordneter Pfad eines Ordners, mit dem Trenner, wie er dasteht (`C:\a\b` → `b`, `C:\a`). */
export function folderParts(path: string): { name: string; parent: string } {
  const trimmed = path.length > 1 ? path.replace(/[\\/]+$/, '') : path
  const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
  if (cut < 0) return { name: trimmed, parent: '' }
  const parent = trimmed.slice(0, cut)
  return { name: folderName(trimmed) || trimmed, parent: parent || trimmed.slice(0, 1) }
}

/** Ein Eintrag unter einem Ordner der Umgebung; die Umgebung selbst ist `''`. */
export function joinEntry(base: string, entry: string): string {
  return base ? base + '/' + entry : entry
}

interface OtherTree {
  path: string
  name: string
  branch: string | null
}

type Tree = Pick<WorktreeView, 'path' | 'branch'>
/** Der Hauptordner der Umgebung und sein Branch. */
interface Root {
  path: string | undefined
  branch: string | null
}

/**
 * Die Arbeitskopie, in der der Ordner einer Session liegt: der Hauptordner der Umgebung oder ein Worktree, auch für
 * einen Unterordner davon. Liegt ein Worktree im Hauptordner (`.claude/worktrees/…`), gilt der tiefste. Nachsichtig
 * nach `cwdMatches` (Schreibung unter Windows und macOS, `/` und `\`); keine Sicherheitsprüfung.
 */
function ownTree(
  folder: string,
  trees: readonly Tree[],
  root: Root,
  platform: PathPlatform
): { tree: Tree; main: boolean } | undefined {
  const candidates = [
    ...(root.path === undefined ? [] : [{ tree: { path: root.path, branch: root.branch }, main: true }]),
    ...trees.map((tree) => ({ tree, main: false }))
  ]
  let own: (typeof candidates)[number] | undefined
  for (const item of candidates) {
    // Beide enthalten den Ordner: Der längere Pfad ist der tiefere.
    if (cwdMatches(item.tree.path, folder, platform) && (!own || item.tree.path.length > own.tree.path.length))
      own = item
  }
  return own
}

/**
 * Die übrigen Arbeitskopien des Repositorys, je eine Zeile mit Branch: alle Worktrees außer dem der Session, und
 * arbeitet sie nicht im Hauptordner, der Hauptordner der Umgebung zuerst.
 */
export function otherTrees(
  trees: readonly WorktreeView[],
  session: { folder: string; root: string | undefined; rootBranch: string | null },
  platform: PathPlatform
): OtherTree[] {
  const { root } = session
  const own = ownTree(session.folder, trees, { path: root, branch: session.rootBranch }, platform)
  const rows = trees
    .filter((tree) => tree !== own?.tree)
    .map((tree) => ({ path: tree.path, name: folderName(tree.path), branch: tree.branch }))
  if (!root || !trees.length || own?.main) return rows
  return [{ path: root, name: folderName(root), branch: session.rootBranch }, ...rows]
}

/**
 * Der Branch des Ordners einer Session: der der Arbeitskopie, in der er liegt (`ownTree`); sonst unbekannt.
 * Dieselbe Regel nutzt **Kontext** im Sessionkopf (`NativeContextDetails.vue`).
 */
export function sessionBranch(
  folder: string | undefined,
  trees: readonly Tree[],
  root: Root,
  platform: PathPlatform
): string | undefined {
  return (folder === undefined ? undefined : ownTree(folder, trees, root, platform)?.tree.branch) ?? undefined
}

export interface ProducedFile {
  /** Der Eintrag relativ zum Arbeitsordner der Session, wie die Änderungsprüfung ihn nennt. */
  entry: string
  /** Zum Öffnen: relativ zur Umgebung; fehlt bei gelöschten, nicht verfügbaren und Dateien außerhalb der Umgebung. */
  open: string | undefined
  name: string
  folder: string
  state: ChangeFile['state']
  added: number
  removed: number
}

const order: Record<ChangeFile['state'], number> = { added: 0, modified: 1, deleted: 2, unavailable: 3 }

/** Was die Session angelegt, geändert oder gelöscht hat: neue zuerst, dann geänderte, gelöschte, nicht verfügbare. */
export function producedFiles(
  set: NativeChangeSet | undefined,
  root: string | undefined,
  platform: PathPlatform
): ProducedFile[] {
  if (!set) return []
  const folder = root === undefined ? undefined : entryInside(root, set.cwd, platform)
  return set.files
    .map((file) => {
      const { added, removed } = changeCount([file])
      const inside = folder === undefined ? undefined : joinEntry(folder, file.entry)
      return {
        entry: file.entry,
        open: file.state === 'deleted' || file.state === 'unavailable' ? undefined : inside,
        ...splitPath(file.entry),
        state: file.state,
        added,
        removed
      }
    })
    .sort((a, b) => order[a.state] - order[b.state])
}
