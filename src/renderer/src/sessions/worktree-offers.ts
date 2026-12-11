/**
 * Wie „Aufräumen“ und „Worktree entfernen …“ in Reiter, Menü ⋯ und Kopf der
 * Worktree-Ansicht dastehen (worktree-management/18, Spec Q38, Q39): als
 * Knopf, gesperrt mit dem Wort, warum („Aufräumen · 1 Session läuft“), oder gar
 * nicht; bei „zusammengeführt“ neben der Basis statt „Aufräumen“ „Worktree
 * entfernen …“ und das Wort „zusammengeführt in main · Hauptordner auf x“.
 * Die Regeln stehen in `src/shared/git/`; hier nur, was die Oberfläche zeigt.
 * Reine Funktionen.
 */
import { cleanUpOffer } from '../../../shared/git/worktree-cleanup'
import { worktreeHolds, type WorktreeHolds } from '../../../shared/git/worktree-holds'
import { removeOffer } from '../../../shared/git/worktree-remove'
import type { WorktreeView } from '../../../shared/git/worktrees'
import type { MenuEntry } from '../../../shared/commands'
import type { Session } from '../../../shared/session'
import { m } from '../composables/use-i18n'

export interface WorktreeOffers {
  cleanUp: ReturnType<typeof cleanUpOffer>
  remove: ReturnType<typeof removeOffer>
  /** Was den Worktree hält; `ending` nennt die Rückfrage unter „Wird beendet“. */
  holds: WorktreeHolds
  /** Was sperrt, als Wort („1 Session läuft · 1 Terminal offen“); leer, wenn nichts sperrt. */
  held: string
}

/** Was sperrt, als Wort in der Sprache der App; leer, wenn nichts sperrt. */
export function heldWord({ sessions, terminals }: Pick<WorktreeHolds, 'sessions' | 'terminals'>): string {
  const words = m().sidebar.worktreeList.held
  return [sessions ? words.sessions(sessions) : '', terminals ? words.terminals(terminals) : '']
    .filter(Boolean)
    .join(' · ')
}

/** Der Eintrag mit dem Wort, warum er gesperrt ist: „Aufräumen · 1 Session läuft“. */
export function withHeld(label: string, held: string): string {
  return held ? `${label} · ${held}` : label
}

/**
 * Die Einträge des Menüs ⋯ mit dem Wort, warum „Aufräumen“ oder „Worktree
 * entfernen …“ gesperrt ist: „Aufräumen · 1 Session läuft“ (Q38). Nie stumm
 * gesperrt, und kein Tooltip.
 */
export function heldLabels<Id extends string>(entries: MenuEntry<Id>[], offers: WorktreeOffers): MenuEntry<Id>[] {
  const blocked = (id: string) =>
    (id === 'worktree-clean-up' && offers.cleanUp === 'blocked') ||
    (id === 'worktree-remove' && offers.remove === 'blocked')
  return entries.map((entry) => (blocked(entry.id) ? { ...entry, label: withHeld(entry.label, offers.held) } : entry))
}

/**
 * Was an einem Worktree geht: aus seinem Zustand, ob der Hauptordner auf der
 * Basis steht (`offBase`, gemessen im Hauptprozess wie beim Aufräumen), den
 * Sessions, die im Raster stehen (`running`), und den offenen Terminals darin.
 */
export function worktreeOffers(
  worktree: Pick<WorktreeView, 'state' | 'offBase'>,
  running: readonly Session[],
  openShells: number
): WorktreeOffers {
  const holds = worktreeHolds(running, openShells)
  const facts = { baseCheckedOut: !worktree.offBase, ...holds }
  return {
    cleanUp: cleanUpOffer(worktree.state, facts),
    remove: removeOffer(worktree.state, facts),
    holds,
    held: heldWord(holds)
  }
}

/**
 * Das Zustandswort bei „zusammengeführt“, wenn der Hauptordner nicht auf der
 * Basis steht (`offBase`, Q39): „zusammengeführt in main · Hauptordner auf feature-x“.
 * `undefined` sonst; dann gilt das Wort aus `worktreeStateWord`. Ohne bekannte
 * Basis gibt es nichts zu nennen.
 */
export function mergedElsewhereWord(
  worktree: Pick<WorktreeView, 'state' | 'base' | 'offBase'> | undefined
): string | undefined {
  if (worktree?.state?.kind !== 'merged' || worktree.base === null || !worktree.offBase) return undefined
  return m().environment.worktree.mergedElsewhere(worktree.base, worktree.offBase.mainBranch)
}
