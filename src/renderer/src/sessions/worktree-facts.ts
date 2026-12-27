/**
 * Was die Oberfläche über einen Worktree sagt: die Faktenwörter seines Zustands
 * (worktree-management/28), auf der Kachel einer Session (`SessionTile.vue`) nur
 * der Name, in ihrer Fußzeile (`SessionFooter.vue`) dazu Zustand und Branch
 * (worktree-management/08). Reine Funktionen;
 * die Texte kommen in der Sprache der App.
 */
import { worktreeName, type WorktreeOwner, type WorktreeView } from '../../../shared/git/worktrees'
import type { Session } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import { stateFacts, type StateFact, type StateFactsView } from '../../../shared/git/worktree-state-facts'
import type { TicketProgress } from '../../../shared/git/worktree-preselect'

/** Wie weit das Ticket eines Besitzers ist (`ticketProgressOf` im Store des Boards). */
export type TicketOf = (owner: WorktreeOwner) => TicketProgress | undefined

/** Eine Angabe als Wort in der Sprache der App. */
function factWord(fact: StateFact): string {
  const words = m().environment.worktree.states
  switch (fact.kind) {
    case 'ahead':
      return words.ahead(fact.commits)
    case 'behind':
      return words.behind(fact.commits)
    case 'ticket':
      return words.ticket[fact.progress]
    case 'merged-into':
      return words.mergedInto(fact.base)
    case 'main-folder-on':
      return words.mainFolderOn(fact.branch)
    case 'merged-squash':
      return words.mergedSquash
    case 'locked-elsewhere':
      return words.lockedElsewhere
    case 'unknown':
    case 'missing':
    case 'merged':
    case 'clean':
    case 'dirty':
    case 'unprepared':
      return words[fact.kind]
  }
}

/**
 * Die Faktenwörter eines Worktrees in fester Reihenfolge (worktree-management/28):
 * „3 Commits voraus“, „offene Änderungen“, „Ticket erledigt“, „2 Commits zurück“,
 * „nicht vorbereitet“ (`stateFacts`). Einzeln, damit eine Zeile zwischen ihnen umbricht.
 */
export function worktreeFactWords(
  worktree: StateFactsView | undefined,
  ticket?: TicketProgress
): { kind: StateFact['kind']; text: string }[] {
  return stateFacts(worktree, ticket).map((fact) => ({ kind: fact.kind, text: factWord(fact) }))
}

/** Dieselben Wörter als ein Text, für Reiter, Fußzeile einer Session und Schalter am Einstieg. */
export function worktreeStateText(worktree: StateFactsView, ticket?: TicketProgress): string {
  return worktreeFactWords(worktree, ticket)
    .map(({ text }) => text)
    .join(' · ')
}

/** Wie `worktreeStateText`, aber leer, solange der Zustand nicht feststeht: Auswahlliste und Rückfrage vor einem Start. */
export function worktreeKnownState(worktree: WorktreeView | undefined, ticketOf: TicketOf): string {
  return worktree?.state ? worktreeStateText(worktree, ticketOf(worktree.owner)) : ''
}

/**
 * Die Wörter des Hauptordners neben seinem Branch (worktree-management/31, Q52):
 * „Basis von n Worktrees“, wenn welche von `branch` abzweigen, dann „offene
 * Änderungen“ oder „sauber“. `changes`: die Zahl der offenen Änderungen; fehlt sie
 * (noch nicht gelesen, nicht lesbar), steht kein Wort da, nie „sauber“.
 */
export function mainFolderWords(
  branch: string | null,
  worktrees: readonly Pick<WorktreeView, 'base'>[],
  changes: number | undefined
): string[] {
  const words = m().environment.worktree.states
  // Ohne Branch ist er von nichts die Basis; auch `base` ist `null`, wenn keine bekannt ist.
  const based = branch ? worktrees.filter(({ base }) => base === branch).length : 0
  return [
    ...(based ? [words.baseOf(based)] : []),
    ...(changes === undefined ? [] : [changes ? words.dirty : words.clean])
  ]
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
 * Der Worktree einer Session, wie die Fußzeile ihn zeigt; ist er entfernt,
 * ohne Namen nur „Worktree entfernt“ als Zustand, der auch im schmalen Feld
 * bleibt (sessions/65); `undefined` im Hauptordner und ohne Git. Der
 * Zustand wie im Reiter (`worktreeStateText`), mit den Tickets des Boards.
 */
export function sessionWorktree(
  session: Pick<Session, 'worktree' | 'worktreeRemoved'> | undefined,
  worktrees: readonly WorktreeView[],
  ticketOf: TicketOf
): { name: string; state: string; branch: string } | undefined {
  const path = session?.worktree
  if (!path) return session?.worktreeRemoved ? { name: '', state: tileWorktree(session), branch: '' } : undefined
  const branch = worktrees.find((worktree) => worktree.path === path)?.branch ?? ''
  return { name: worktreeName(path), state: worktreeStateAt(path, worktrees, ticketOf), branch }
}

/**
 * Der Pfad eines Worktrees, den Git noch nennt; sonst `undefined`. Nur ein
 * bekannter Worktree hat eine Ansicht, zu der sein Name führt (worktree-management/22).
 */
export function knownWorktreePath(path: string | undefined, worktrees: readonly WorktreeView[]): string | undefined {
  return path !== undefined && worktrees.some((known) => known.path === path) ? path : undefined
}

/**
 * Der Zustand des Worktrees `path` wie im Reiter (`worktreeStateText`), mit den
 * Tickets des Boards; leer, solange er unbekannt ist. Für den Schalter am
 * Einstieg: „⑂ 07-slug · 2 Commits voraus“ (worktree-management/20).
 * Ohne „Ticket offen“: An beiden Orten steht das Ticket schon daneben.
 */
export function worktreeStateAt(path: string, worktrees: readonly WorktreeView[], ticketOf: TicketOf): string {
  const known = worktrees.find((worktree) => worktree.path === path)
  return worktreeKnownState(known, (owner) => {
    const ticket = ticketOf(owner)
    return ticket === 'open' ? undefined : ticket
  })
}
