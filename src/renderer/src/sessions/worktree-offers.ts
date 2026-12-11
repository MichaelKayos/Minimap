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
import { heldAtAll, worktreeHolds, type WorktreeHolds } from '../../../shared/git/worktree-holds'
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
  /**
   * „Vorbereiten“ (worktree-management/20): nur bei „nicht vorbereitet“ mit Ordner;
   * gesperrt, solange irgendetwas ihn hält, auch eine freie Session (`heldAtAll`).
   */
  prepare: 'offered' | 'blocked' | 'none'
  /** Was „Vorbereiten“ sperrt, als Wort; freie Sessions zählen mit. */
  prepareHeld: string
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
  return entries.map((entry) => {
    if (blocked(entry.id)) return { ...entry, label: withHeld(entry.label, offers.held) }
    if (entry.id === 'worktree-prepare' && offers.prepare === 'blocked')
      return { ...entry, label: withHeld(entry.label, offers.prepareHeld) }
    return entry
  })
}

/**
 * Was an einem Worktree geht: aus seinem Zustand, ob der Hauptordner auf der
 * Basis steht (`offBase`, gemessen im Hauptprozess wie beim Aufräumen), den
 * Sessions, die im Raster stehen (`running`), und den offenen Terminals darin.
 */
export function worktreeOffers(
  worktree: Pick<WorktreeView, 'state' | 'offBase' | 'unprepared' | 'branch'>,
  running: readonly Session[],
  openShells: number
): WorktreeOffers {
  const holds = worktreeHolds(running, openShells)
  const facts = { baseCheckedOut: !worktree.offBase, ...holds }
  return {
    cleanUp: cleanUpOffer(worktree.state, facts),
    remove: removeOffer(worktree.state, { ...facts, detached: worktree.branch === null }),
    holds,
    held: heldWord(holds),
    prepare: prepareOffer(worktree, holds),
    prepareHeld: heldWord({ sessions: holds.sessions + holds.ending.length, terminals: holds.terminals })
  }
}

/** „Vorbereiten“: nur bei „nicht vorbereitet“, wenn der Ordner da ist; gesperrt, solange etwas ihn hält. */
function prepareOffer(
  { state, unprepared }: Pick<WorktreeView, 'state' | 'unprepared'>,
  holds: WorktreeHolds
): WorktreeOffers['prepare'] {
  if (!unprepared || !state || state.kind === 'missing') return 'none'
  return heldAtAll(holds) ? 'blocked' : 'offered'
}
