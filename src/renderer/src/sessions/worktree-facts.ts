/**
 * Was Kachel (`SessionTile.vue`) und Kopfzeile (`SessionHeader.vue`) über den
 * Worktree einer Session sagen (worktree-management/08): auf der Kachel nur den
 * Namen, in der Kopfzeile dazu Zustand als Wort und Branch. Reine Funktionen;
 * die Texte kommen in der Sprache der App.
 */
import { worktreeName, type WorktreeState, type WorktreeView } from '../../../shared/git/worktrees'
import type { Session } from '../../../shared/session'
import type { Ticket } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'
import { ticketDone } from './worktree-list'

/** Der Zustand als Wort; leer, solange er nicht feststeht. */
export function worktreeStateWord(state: WorktreeState | null | undefined): string {
  const words = m().environment.worktree.states
  if (!state) return ''
  if (state.kind === 'merged' && state.squash) return words.mergedSquash
  return state.kind === 'ahead' ? words.ahead(state.commits) : words[state.kind]
}

/** Zustände, neben denen „Basis n neuer“ steht; zusammengeführt ist die Basis immer neuer. */
const BEHIND_SHOWN = new Set<WorktreeState['kind']>(['clean', 'dirty', 'ahead'])

/**
 * Der Zustand, wie Reiter, Kopf der Ansicht und Kopfzeile ihn zeigen
 * (worktree-management/24): bei Commits voraus und erledigtem Ticket „Ticket
 * erledigt · n Commits voraus“ (Q17), dazu „Basis n neuer“, wenn die Basis
 * seit der Abzweigung weitergelaufen ist; bei „fehlt“ mit fremder Sperre
 * „fehlt · fremd gesperrt“; zusammengeführt, aber der Hauptordner steht nicht
 * auf der Basis (`offBase`, worktree-management/18, Q39): „zusammengeführt in
 * main · Hauptordner auf feature-x“. Leer, solange der Zustand nicht feststeht.
 */
export function worktreeStateText(
  worktree: Pick<WorktreeView, 'state' | 'behind' | 'lockedByOther' | 'offBase'> & { base?: string | null },
  ticketIsDone = false
): string {
  const { state, behind, lockedByOther, base, offBase } = worktree
  const words = m().environment.worktree.states
  if (!state) return ''
  if (state.kind === 'missing') return lockedByOther ? words.missingLockedElsewhere : words.missing
  if (state.kind === 'merged' && offBase && base)
    return m().environment.worktree.mergedElsewhere(base, offBase.mainBranch)
  const word = state.kind === 'ahead' && ticketIsDone ? words.ticketDone(state.commits) : worktreeStateWord(state)
  const moved = behind && BEHIND_SHOWN.has(state.kind) ? words.baseAhead(behind) : ''
  return [word, moved].filter(Boolean).join(' · ')
}

/**
 * Der Name des Worktrees auf der Kachel; ist er entfernt, „Worktree entfernt“
 * (worktree-management/11, Q18); leer im Hauptordner und ohne Git.
 */
export function tileWorktree(session: Pick<Session, 'worktree' | 'worktreeRemoved'>): string {
  if (session.worktree) return worktreeName(session.worktree)
  return session.worktreeRemoved ? m().environment.worktree.removed : ''
}

/**
 * Der Worktree einer Session, wie die Kopfzeile ihn zeigt; ist er entfernt,
 * nur „Worktree entfernt“; `undefined` im Hauptordner und ohne Git. Der
 * Zustand wie im Reiter (`worktreeStateText`), mit den Tickets des Boards.
 */
export function sessionWorktree(
  session: Pick<Session, 'worktree' | 'worktreeRemoved'> | undefined,
  worktrees: readonly WorktreeView[],
  tickets: readonly Pick<Ticket, 'feature' | 'number' | 'status'>[] = []
): { name: string; state: string; branch: string } | undefined {
  const path = session?.worktree
  if (!path) return session?.worktreeRemoved ? { name: tileWorktree(session), state: '', branch: '' } : undefined
  const known = worktrees.find((worktree) => worktree.path === path)
  const state = known ? worktreeStateText(known, ticketDone(known.owner, tickets)) : ''
  return { name: worktreeName(path), state, branch: known?.branch ?? '' }
}
