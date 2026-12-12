/**
 * Was die Ansicht eines Worktrees über seine Commits und Dateien zeigt
 * (worktree-management/16): Zeilen mit Wort statt Buchstabe, wohin ein Klick
 * auf eine Datei führt, und wie viel eine lange Liste zuerst zeigt. Reine
 * Funktionen; die Texte kommen in der Sprache der App.
 */
import type { CommittedFile, UncommittedFile, WorktreeDetails } from '../../../shared/git/worktree-details'
import { startsProgram } from '../../../shared/explorer/explorer-open'
import { entryInside, type PathPlatform } from '../../../shared/path-containment'
import { m } from '../composables/use-i18n'

/** So viele Commits zeigt die Ansicht zuerst, der Rest kommt mit „und n weitere“. */
export const SHOWN_COMMITS = 10

/** So viele Dateien zeigt eine Liste zuerst. */
export const SHOWN_FILES = 20

/** Ein Commit kurz, wie `git log --oneline` ihn meist zeigt. */
export const shortHash = (hash: string): string => hash.slice(0, 8)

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
  environmentPath: string,
  worktree: string | null,
  file: Pick<CommittedFile | UncommittedFile, 'path' | 'change'>,
  platform: PathPlatform
): FileTarget | undefined {
  if (file.change === 'deleted' || file.path.endsWith('/')) return undefined
  if (worktree === null) return { kind: 'preview', entry: file.path }
  const inside = entryInside(environmentPath, worktree, platform)
  if (inside === undefined || inside === '') {
    // Wie der Hauptprozess (`worktreeFileToOpen`): die strengste Regel, nur nach dem Namen.
    const asDocument = { path: file.path, folder: false, executable: false }
    return { kind: startsProgram('win32', asDocument) ? 'worktree' : 'system', worktree, file: file.path }
  }
  return { kind: 'preview', entry: `${inside}/${file.path}` }
}

/** Eine Zeile einer Liste von Dateien: Pfad, bei Umbenennung der alte, Art als Wort, Zeilen. */
export interface FileRow {
  key: string
  path: string
  from: string | null
  word: string
  /** Die Vormerkung als Wort, nur bei offenen Änderungen; leer, wenn nichts vorgemerkt ist. */
  staging: string
  /** Zeilen dazu und weg; `binary` ohne Zeilen, `undefined` bei offenen Änderungen. */
  lines: { added: number; deleted: number } | 'binary' | undefined
  target: FileTarget | undefined
}

/** Wo die Dateien liegen: die Umgebung, der Worktree (`null` der Hauptordner) und das System. */
interface Place {
  environmentPath: string
  worktree: string | null
  platform: PathPlatform
}

/** Die Zeile einer Datei; was nur eine der beiden Listen hat (Vormerkung, Zeilen), kommt dazu. */
function rowOf(
  file: CommittedFile | UncommittedFile,
  place: Place,
  extra: Pick<FileRow, 'staging' | 'lines'>
): FileRow {
  return {
    key: file.path,
    path: file.path,
    from: file.from,
    word: m().environment.worktree.details.changes[file.change],
    ...extra,
    target: fileTarget(place.environmentPath, place.worktree, file, place.platform)
  }
}

export function committedRows(files: readonly CommittedFile[], place: Place): FileRow[] {
  return files.map((file) =>
    rowOf(file, place, {
      staging: '',
      lines: file.added === null || file.deleted === null ? 'binary' : { added: file.added, deleted: file.deleted }
    })
  )
}

export function uncommittedRows(files: readonly UncommittedFile[], place: Place): FileRow[] {
  const staging = m().environment.worktree.details.staging
  return files.map((file) =>
    rowOf(file, place, { staging: file.staging === 'unstaged' ? '' : staging[file.staging], lines: undefined })
  )
}

/**
 * Der Teil einer Liste, den die Ansicht zeigt: zuerst `cap`, aufgeklappt alle
 * gelesenen. `more`: wie viele hinter dem Knopf „und n weitere“ warten;
 * `beyond`: wie viele es gibt, die nicht gelesen sind (über der Grenze des Hauptprozesses).
 */
export function cappedList<T>(
  list: readonly T[],
  { total, cap, expanded }: { total: number; cap: number; expanded: boolean }
): { shown: readonly T[]; more: number; beyond: number } {
  const shown = expanded ? list : list.slice(0, cap)
  const beyond = Math.max(0, total - list.length)
  return { shown, more: list.length - shown.length, beyond: shown.length === list.length ? beyond : 0 }
}

/** Die Angaben im Kopf: Commit, wann der neueste Commit des Branches war, zurück, gesperrt. */
export function headFacts(details: WorktreeDetails): {
  head: string
  lastCommit: number | undefined
  behind: string
  locked: string
} {
  const words = m().environment.worktree.details
  return {
    head: details.head ? shortHash(details.head) : '',
    lastCommit: details.commits?.[0]?.time,
    behind: details.behind ? words.behind(details.behind) : '',
    locked: details.locked ? words.locked : ''
  }
}
