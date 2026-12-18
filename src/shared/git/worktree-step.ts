/**
 * Was an einem Worktree geht, der eine Schritt im Lebenszyklus (worktree-management/28, Spec
 * Q43, Q45, Q46) und was ihn sperrt, für Kopf der Ansicht, Reiter und Menü ⋯.
 * Die Kennung ist die des Menüs ⋯ (`worktree-menu-commands.ts`): Name und
 * Handler kommen von dort. Reine Funktionen; Fälle in `fixtures/git/worktree-step.json`.
 */
import type { WorktreeMenuCommandId } from '../worktree-menu-commands'
import { cleanUpOffer } from './worktree-cleanup'
import { heldAtAll, worktreeHolds, type HeldSession, type WorktreeHolds } from './worktree-holds'
import type { TicketProgress } from './worktree-preselect'
import { removeOffer } from './worktree-remove'
import type { WorktreeView } from './worktrees'

/** Was an einem Worktree geht; `holds` sagt auch, was sperrt. */
export interface WorktreeOffers {
  cleanUp: ReturnType<typeof cleanUpOffer>
  remove: ReturnType<typeof removeOffer>
  /**
   * „Vorbereiten“ (worktree-management/20): nur bei „nicht vorbereitet“ mit Ordner;
   * gesperrt, solange irgendetwas ihn hält, auch eine freie Session (`heldAtAll`).
   */
  prepare: 'offered' | 'blocked' | 'none'
  /** Was den Worktree hält; `ending` nennt die Rückfrage unter „Wird beendet“. */
  holds: WorktreeHolds
  /** Fremd gesperrt: hält Aufräumen und Entfernen, nicht „Vorbereiten“. */
  lockedByOther: boolean
}

/**
 * Was an einem Worktree geht: aus seinem Zustand, ob der Hauptordner auf der
 * Basis steht (`offBase`, gemessen im Hauptprozess wie beim Aufräumen), den
 * Sessions, die im Raster stehen (`running`), und den offenen Terminals darin.
 */
export function worktreeOffers(
  worktree: Pick<WorktreeView, 'state' | 'offBase' | 'unprepared' | 'branch' | 'lockedByOther'>,
  running: readonly HeldSession[],
  openShells: number
): WorktreeOffers {
  const holds = worktreeHolds(running, openShells)
  const lockedByOther = worktree.lockedByOther === true
  const facts = { baseCheckedOut: !worktree.offBase, ...holds, lockedByOther }
  return {
    cleanUp: cleanUpOffer(worktree.state, facts),
    remove: removeOffer(worktree.state, { ...facts, detached: worktree.branch === null }),
    holds,
    lockedByOther,
    prepare: prepareOffer(worktree, holds)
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

export type WorktreeStepId = Extract<
  WorktreeMenuCommandId,
  'worktree-prepare' | 'worktree-merge' | 'worktree-clean-up' | 'worktree-remove' | 'worktree-remove-entry'
>

/** Warum eine Aktion gesperrt ist: so viele Sessions und Terminals halten den Worktree, oder eine fremde Sperre. */
export type Held = Pick<WorktreeHolds, 'sessions' | 'terminals'> & { lockedByOther?: true }

/**
 * Was die Aktion `id` sperrt; `undefined`, wenn sie nicht gesperrt ist. „Vorbereiten“
 * sperren auch freie Sessions: Es fragt nicht und beendet nichts.
 */
export function heldBy(
  id: string,
  { cleanUp, remove, prepare, holds, lockedByOther }: WorktreeOffers
): Held | undefined {
  const offer = new Map<string, string>([
    ['worktree-clean-up', cleanUp],
    ['worktree-remove', remove],
    ['worktree-prepare', prepare]
  ]).get(id)
  if (offer !== 'blocked') return undefined
  const { sessions, terminals } = holds
  if (id === 'worktree-prepare') return { sessions: sessions + holds.ending.length, terminals }
  return { sessions, terminals, ...(lockedByOther && { lockedByOther }) }
}

/** Nach der Vorbereitung: aufräumen, entfernen (Basis nicht im Hauptordner), zusammenführen oder nichts. */
function finishing(
  state: WorktreeView['state'],
  { cleanUp, remove }: WorktreeOffers,
  ticket: TicketProgress | undefined
): WorktreeStepId | undefined {
  if (cleanUp === 'elsewhere') return remove === 'none' ? undefined : 'worktree-remove'
  if (cleanUp !== 'none') return 'worktree-clean-up'
  // Bei offenem Ticket (Q45) und offenen Änderungen ist die Arbeit nicht fertig.
  const finished = ticket === 'done' || ticket === 'review'
  return state?.kind === 'ahead' && finished ? 'worktree-merge' : undefined
}

/**
 * Der Schritt nach der Tabelle „Schritt je Zustand“ der Informationsarchitektur;
 * `undefined`: keiner, auch solange der Zustand nicht feststeht. `ticket`: wie weit
 * das Ticket des Besitzers im Board ist (`ticketProgressLookup`). Was ihn sperrt, sagt `heldBy`.
 */
export function worktreeStep(
  { state, lockedByOther }: Pick<WorktreeView, 'state' | 'lockedByOther'>,
  offers: WorktreeOffers,
  ticket: TicketProgress | undefined
): WorktreeStepId | undefined {
  if (state?.kind === 'missing') return lockedByOther ? undefined : 'worktree-remove-entry'
  return offers.prepare === 'none' ? finishing(state, offers, ticket) : 'worktree-prepare'
}
