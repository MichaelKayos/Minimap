/**
 * Was die Ansicht eines Worktrees über seine Commits und Dateien zeigt
 * (worktree-management/16): Zeilen mit Wort statt Buchstabe, wohin ein Klick
 * auf eine Datei führt, und wie viel eine lange Liste zuerst zeigt. Reine
 * Funktionen; die Texte kommen in der Sprache der App.
 */
import { isFullHash } from '../../../shared/git/history'
import type { CommittedFile, UncommittedFile } from '../../../shared/git/worktree-details'
import {
  commitOf,
  type WorktreeComparison,
  type WorktreeDiff,
  type WorktreeDiffTarget
} from '../../../shared/git/worktree-diff'
import { startsProgram } from '../../../shared/explorer/explorer-open'
import { entryInside, type PathPlatform } from '../../../shared/path-containment'
import { m } from '../composables/use-i18n'

/** So viele Commits zeigt die Ansicht zuerst, der Rest kommt mit „und n weitere“. */
export const SHOWN_COMMITS = 10

/** So viele Dateien zeigt eine Liste zuerst. */
export const SHOWN_FILES = 20

/** Um so viele Zeilen wächst eine Liste mit „und n weitere“: Tausende auf einmal hielten die Seite auf. */
export const MORE_ROWS = 500

/** Ein Commit kurz, wie `git log --oneline` ihn meist zeigt. */
export const shortHash = (hash: string): string => hash.slice(0, 8)

/** Eine Datei, wie der Hauptprozess sie nennt: committet oder offen. */
export type ListedFile = CommittedFile | UncommittedFile

/** Wo die Dateien liegen: der Worktree (`null` der Hauptordner) und sein Ordner in der Umgebung mit `/`, sonst leer. */
export interface Place {
  worktree: string | null
  prefix: string
}

/** Der Ort aller Dateien eines Worktrees, einmal je Ansicht. */
export function placeOf<Worktree extends string | null>(
  environmentPath: string,
  worktree: Worktree,
  platform: PathPlatform
): Place & { worktree: Worktree } {
  const inside = worktree === null ? '' : entryInside(environmentPath, worktree, platform)
  return { worktree, prefix: inside ? `${inside}/` : '' }
}

/**
 * Wohin ein Klick auf eine Datei führt: in die Vorschau, wenn sie in der
 * Umgebung liegt (der Hauptordner, ein Worktree darin), sonst (ein Worktree
 * daneben, wie Minimap sie anlegt) ein Dokument mit dem Programm des Systems
 * und alles, was ein Programm starten könnte (Programmcode, `startsProgram`
 * nach dem Namen), nur lesend in der Vorschau des Worktrees (`worktree`). Eine
 * gelöschte Datei und ein ganz neuer Ordner (`name/`) öffnen nichts.
 */
export type FileTarget =
  | { kind: 'preview'; entry: string }
  | { kind: 'system' | 'worktree'; worktree: string; file: string }

export function fileTarget(
  { worktree, prefix }: Place,
  file: Pick<ListedFile, 'path' | 'change'>
): FileTarget | undefined {
  if (file.change === 'deleted' || file.path.endsWith('/')) return undefined
  if (worktree === null || prefix) return { kind: 'preview', entry: `${prefix}${file.path}` }
  // Wie der Hauptprozess (`worktreeFileToOpen`): die strengste Regel, nur nach dem Namen.
  const asDocument = { path: file.path, folder: false, executable: false }
  return { kind: startsProgram('win32', asDocument) ? 'worktree' : 'system', worktree, file: file.path }
}

/** Womit ein Diff verglichen wird: `Branch ← Basis` (ohne Branch der Commit, kurz), „Offene Änderungen“ oder „Commit <kurz>“. */
export function comparisonLabel({ comparison }: WorktreeDiffTarget, range: WorktreeDiff['range']): string {
  const words = m().environment.worktree.details
  if (comparison.kind === 'uncommitted') return words.uncommitted
  if (comparison.kind === 'commit') return words.commit(shortHash(comparison.hash))
  return range ? `${isFullHash(range.tip) ? shortHash(range.tip) : range.tip} ← ${range.base}` : ''
}

/** „Diff von <Pfad>“, der Name von ±; in einem Commit mit ihm, denn dieselbe Datei steht dort noch einmal. */
export function diffLabel({ path, comparison }: WorktreeDiffTarget): string {
  const hash = commitOf(comparison)
  const words = m().environment.worktree.details
  return hash === null ? words.diffOf(path) : words.diffInCommit(path, shortHash(hash))
}

/** Eine Zeile einer Liste von Dateien: Pfad, bei Umbenennung der alte, Art als Wort, Zeilen. */
interface FileRow {
  path: string
  from: string | null
  word: string
  /** Die Vormerkung als Wort, nur bei offenen Änderungen; leer, wenn nichts vorgemerkt ist. */
  staging: string
  /** Zeilen dazu und weg; `binary` ohne Zeilen, `undefined` bei offenen Änderungen. */
  lines: { added: number; deleted: number } | 'binary' | undefined
  target: FileTarget | undefined
  /** Ihr Diff; ein ganz neuer Ordner (`name/`) hat keinen. */
  diff: WorktreeDiffTarget | undefined
  /** Die Datei gibt es nicht mehr. */
  gone: boolean
}

/** Die Zeile einer Datei; Vormerkung nur bei offenen Änderungen, Zeilen nur bei committeten. */
export function fileRow(file: ListedFile, place: Place, comparison: WorktreeComparison): FileRow {
  const words = m().environment.worktree.details
  return {
    path: file.path,
    from: file.from,
    word: words.changes[file.change],
    staging: 'staging' in file && file.staging !== 'unstaged' ? words.staging[file.staging] : '',
    lines: 'staging' in file ? undefined : linesOf(file),
    target: fileTarget(place, file),
    diff: file.path.endsWith('/') ? undefined : { worktree: place.worktree, comparison, path: file.path },
    gone: file.change === 'deleted'
  }
}

const linesOf = ({ added, deleted }: CommittedFile): FileRow['lines'] =>
  added === null || deleted === null ? 'binary' : { added, deleted }

/** Die Dateien, deren Pfad oder alter Pfad `query` enthält, ohne Groß und Klein (Q54); ohne Eingabe alle. */
export function filteredFiles(files: readonly ListedFile[], query: string): readonly ListedFile[] {
  const wanted = query.trim().toLowerCase()
  if (!wanted) return files
  return files.filter(({ path, from }) => [path, from ?? ''].some((one) => one.toLowerCase().includes(wanted)))
}

/**
 * Der Teil einer Liste, den die Ansicht zeigt: die ersten `limit`. `more`: wie viele hinter dem Knopf „und n weitere“ warten;
 * `beyond`: wie viele es gibt, die nicht gelesen sind (über der Grenze des Hauptprozesses).
 */
export function cappedList<T>(
  list: readonly T[],
  { total, limit }: { total: number; limit: number }
): { shown: readonly T[]; more: number; beyond: number } {
  const shown = list.slice(0, limit)
  const beyond = Math.max(0, total - list.length)
  return { shown, more: list.length - shown.length, beyond: shown.length === list.length ? beyond : 0 }
}

/**
 * Die Datei, deren Zeile nach dem Diff wieder den Fokus bekommt (worktree-management/30):
 * nur, wenn die Liste zu sehen ist (`hidden`, etwa hinter dem Diff) und der Diff aus ihr kam.
 */
export function returningPath(
  target: WorktreeDiffTarget | undefined,
  hidden: boolean,
  owns: (target: WorktreeDiffTarget) => boolean
): string | undefined {
  return !hidden && target && owns(target) ? target.path : undefined
}

/**
 * Die Zeile von `path` in der Liste (`index`, -1, wenn sie fehlt) und wie viele Zeilen die
 * Liste dafür zeigt: Steht die Datei hinter `limit`, wächst sie um `MORE_ROWS` über sie hinaus.
 */
export function returnRow(rows: readonly ListedFile[], path: string, limit: number): { index: number; limit: number } {
  const index = rows.findIndex((row) => row.path === path)
  return { index, limit: index >= limit ? index + MORE_ROWS : limit }
}
