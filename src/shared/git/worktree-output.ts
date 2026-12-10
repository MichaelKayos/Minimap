/**
 * Was die Worktree-Befehle aus ADR 0016 sagen: reine Funktionen über die rohe
 * Ausgabe. Nur Exit-Codes und Ausgaben in festem Format zählen, nie der Text
 * einer Fehlermeldung. Was daraus für Zustand und Aufräumen folgt, entscheidet
 * der Nutzer dieser Funktionen.
 */
import type { GitAnswer } from './git-availability'

/** Ein Eintrag aus `git worktree list --porcelain`. */
export interface WorktreeEntry {
  /** Der Ordner, wie Git ihn führt (unter Windows mit `/`). */
  path: string
  /** Der Commit; `null` im nackten Repo. */
  head: string | null
  /** Der Branch ohne `refs/heads/`; `null` ohne Branch (detached) und im nackten Repo. */
  branch: string | null
  bare: boolean
  /**
   * Gesperrt (`worktree add --lock`, `worktree lock`). Git meldet das erst ab 2.31;
   * davor immer `false`. Ein gesperrter Worktree, dessen Ordner fehlt, gilt Git
   * nicht als `prunable`.
   */
  locked: boolean
  /** Verwaist, `worktree prune` entfernt ihn (ab Git 2.31, nur ungesperrt). */
  prunable: boolean
}

const HEADS = 'refs/heads/'

/**
 * Liest `git worktree list --porcelain`: je Eintrag eine Zeile je Angabe, eine
 * Leerzeile danach. Ohne `-z`, das es erst ab Git 2.36 gibt; Pfade stehen dort
 * ungequotet bis zum Zeilenende. Unbekannte Angaben späterer Versionen zählen
 * nicht. Beginnt ein Eintrag nicht mit `worktree`, ist es keine solche Ausgabe.
 *
 * Grenze: Ein Pfad mit Zeilenumbruch ist ohne `-z` nicht eindeutig zu lesen;
 * er zerfällt in falsche Angaben oder macht die Ausgabe unlesbar. Minimap legt
 * solche Pfade nicht an; ein Umschalten auf `-z` ab 2.36 gibt es bewusst nicht.
 */
export function parseWorktreeList(output: string): WorktreeEntry[] | undefined {
  const entries: WorktreeEntry[] = []
  for (const block of output.split(/\r?\n\r?\n/)) {
    if (block.trim() === '') continue
    const entry = readEntry(block.split(/\r?\n/))
    if (!entry) return undefined
    entries.push(entry)
  }
  return entries.length > 0 ? entries : undefined
}

/** Ein Eintrag aus seinen Zeilen; die erste nennt den Ordner. */
function readEntry(lines: readonly string[]): WorktreeEntry | undefined {
  const [first, ...rest] = lines
  if (!first?.startsWith('worktree ')) return undefined
  const entry: WorktreeEntry = {
    path: first.slice('worktree '.length),
    head: null,
    branch: null,
    bare: false,
    locked: false,
    prunable: false
  }
  for (const line of rest) readAttribute(line, entry)
  return entry
}

/** Eine Angabe: Name, dann nach einem Leerzeichen der Wert, falls es einen gibt. */
function readAttribute(line: string, entry: WorktreeEntry): void {
  const space = line.indexOf(' ')
  const label = space < 0 ? line : line.slice(0, space)
  const value = space < 0 ? '' : line.slice(space + 1)
  if (label === 'HEAD') entry.head = value
  else if (label === 'branch') entry.branch = value.startsWith(HEADS) ? value.slice(HEADS.length) : value
  else if (label === 'bare') entry.bare = true
  else if (label === 'locked') entry.locked = true
  else if (label === 'prunable') entry.prunable = true
}

/** Die Zahl aus `git rev-list --count`; sonst nichts. */
export function commitCountOf(run: GitAnswer): number | undefined {
  if ('reason' in run || run.exitCode !== 0) return undefined
  const count = run.stdout.trim()
  return /^\d+$/.test(count) ? Number(count) : undefined
}

/**
 * Die Pfade aus `git diff --name-only -z`, je einer bis `\0`, ungequotet; bei
 * einem Fehler nichts, nie „keine“.
 */
export function committedPathsOf(run: GitAnswer): string[] | undefined {
  if ('reason' in run || run.exitCode !== 0) return undefined
  return run.stdout.split('\0').filter((path) => path !== '')
}

/**
 * Aus `git merge-base --is-ancestor <branch> <basis>`: wahr, wenn die Basis jeden
 * Commit des Branches enthält (Exit 0), falsch bei eigenen Commits (Exit 1),
 * sonst nichts. Ein Branch ohne eigenen Commit gilt damit auch als enthalten.
 */
export function mergedOf(run: GitAnswer): boolean | undefined {
  if ('reason' in run) return undefined
  if (run.exitCode === 0) return true
  return run.exitCode === 1 ? false : undefined
}

/** Der Branch aus `git symbolic-ref --quiet --short HEAD`; ohne Branch (Exit 1) und bei Fehlern nichts. */
export function currentBranchOf(run: GitAnswer): string | undefined {
  if ('reason' in run || run.exitCode !== 0) return undefined
  return run.stdout.trim() || undefined
}
