/**
 * Was ein Blick des Beobachters (`worktree-watch.ts`) einer Sicht auf einen
 * Worktree über Zustand und Besitzer hinaus mitgibt, jede Angabe nur, wenn sie
 * gilt: „n Commits zurück“ (worktree-management/24), der Commit (16), ob der
 * Hauptordner auf der Basis steht (18), die fremde Sperre (24) und „nicht
 * vorbereitet“ (20). Aus worktree-watch.ts, dort wären es zu viele Zeilen.
 */
import { withOffBase } from '../../shared/git/worktree-cleanup'
import type { WorktreeView } from '../../shared/git/worktrees'

interface ViewExtras {
  automaticBranch?: string | undefined
  /** Commits der Basis, die dem Branch fehlen. */
  behind: number | undefined
  /** Der Hauptordner mit seinem Branch. */
  main: { branch: string | null } | undefined
  head: string | null
  folder: boolean
  locked: boolean
  /** Hat Minimap ihn angelegt (und gesperrt)? */
  own: boolean
  /** Lief die Vorbereitung bis zum Ende, oder gab es keine (worktree-management/19)? */
  prepared: boolean
}

/** Die Sicht mit allem, was gilt; was nicht gilt, fehlt als Schlüssel. */
export function withExtras(
  view: WorktreeView,
  { automaticBranch, behind, main, head, folder, locked, own, prepared }: ViewExtras
) {
  if (automaticBranch) view.automaticBranch = automaticBranch
  if (behind) view.behind = behind
  withOffBase(view, main)
  // Mit dem Commit erfährt die Seite auch ein `commit --amend`: Die Ansicht des Worktrees liest dann neu.
  if (head) view.head = head
  // Eine fremde Sperre löst Minimap nie: Aufräumen und Entfernen lehnte der Hauptprozess ab (`locked`).
  if (locked && !own) view.lockedByOther = true
  if (folder && !prepared) view.unprepared = true
  return view
}
