/**
 * Vorauswahl und Rückfrage beim Start einer Session (worktree-management/05,
 * Spec Q2, Q9, Q12): An jedem Einstieg ist der Worktree des Tickets
 * vorausgewählt, sonst der des Features, sonst ein neuer, wenn die
 * Voreinstellung des Ordners an ist, sonst keiner. Läuft im gewählten
 * Worktree schon eine Session, fragt Minimap zuerst. Reine Funktionen; Fälle
 * in `fixtures/git/worktree-preselect.json`.
 */
import { isClosed, isLiveSession } from '../workflow/board'
import type { Ticket } from '../workflow/model'
import { sessionStatuses, type Session } from '../session'
import { slugOf } from './new-worktree'
import type { WorktreeOwner, WorktreeView } from './worktrees'

/** Woran eine Session startet: ein Ticket (mit seinem Feature), ein Feature oder nichts (freie Session). */
export interface WorktreeSubject {
  ticket?: { feature: string; number: string } | undefined
  feature?: string | undefined
}

/** Was ein Einstieg vorauswählt. */
export type WorktreePreselection = { kind: 'none' } | { kind: 'new' } | { kind: 'existing'; path: string }

/** Ein Feature aus dem Branch heißt wie sein Slug, eines aus dem Gedächtnis wie sein Ordner. */
const sameFeature = (a: string, b: string): boolean => slugOf(a) === slugOf(b)

/** `07` und `7` sind dasselbe Ticket: Der Branch trägt die Nummer, wie sie im Dateinamen steht. */
const sameNumber = (a: string, b: string): boolean => Number.parseInt(a, 10) === Number.parseInt(b, 10)

function ownsTicket(owner: WorktreeOwner, ticket: { feature: string; number: string }): boolean {
  return (
    owner.kind === 'ticket' && sameFeature(owner.feature, ticket.feature) && sameNumber(owner.number, ticket.number)
  )
}

function ownsFeature(owner: WorktreeOwner, feature: string): boolean {
  return owner.kind === 'feature' && sameFeature(owner.feature, feature)
}

/**
 * Ist das Ticket, dem der Worktree gehört, im Board geschlossen
 * (worktree-management/24, Q17)? Das Board zeigt schon die Fassung aus dem
 * Worktree (worktree-management/12). Dieselbe Zuordnung wie die Vorauswahl
 * (`ownsTicket`): das Feature über seinen Slug, die Nummer als Zahl („4“ ist
 * „04“); archiviert zählt nicht. Ohne Ticket als Besitzer nie.
 */
export function ticketDone(
  owner: WorktreeOwner,
  tickets: readonly Pick<Ticket, 'feature' | 'number' | 'status'>[]
): boolean {
  const own = tickets.find((ticket) => ownsTicket(owner, ticket))
  return !!own && isClosed(own)
}

/** Fehlt der Ordner oder ist er zusammengeführt (auch mit Squash), steht ein Worktree nicht zur Wahl. */
const selectable = (state: WorktreeView['state']): boolean => state?.kind !== 'missing' && state?.kind !== 'merged'

/**
 * Der neueste Worktree, der passt; einer, dessen Ordner fehlt, steht nicht zur
 * Wahl, ein zusammengeführter (auch mit Squash) ebenso nicht: Eine neue Session
 * darin sperrte sein Aufräumen wieder (worktree-management/20).
 */
function newestOf(
  worktrees: readonly Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'>[],
  fits: (owner: WorktreeOwner) => boolean
): string | undefined {
  let found: { path: string; since: number } | undefined
  for (const worktree of worktrees) {
    if (!selectable(worktree.state) || !fits(worktree.owner)) continue
    if (!found || worktree.since > found.since) found = worktree
  }
  return found?.path
}

/**
 * Die Vorauswahl (Q9). `preferNew`: die Voreinstellung des Ordners;
 * `available`: Worktrees gehen hier (Git taugt, der Ordner ist der Hauptordner).
 */
export function preselectWorktree(
  subject: WorktreeSubject,
  worktrees: readonly Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'>[],
  { preferNew, available }: { preferNew: boolean; available: boolean }
): WorktreePreselection {
  if (!available) return { kind: 'none' }
  const { ticket } = subject
  const feature = subject.feature ?? ticket?.feature
  const path =
    (ticket && newestOf(worktrees, (owner) => ownsTicket(owner, ticket))) ??
    (feature === undefined ? undefined : newestOf(worktrees, (owner) => ownsFeature(owner, feature)))
  if (path !== undefined) return { kind: 'existing', path }
  return preferNew ? { kind: 'new' } : { kind: 'none' }
}

/** Die Dringlichkeit in der Reihenfolge von `sessionStatuses`; eine eben gefundene Session ohne Status zählt wie „läuft“. */
const urgency = ({ status }: Pick<Session, 'status'>): number => sessionStatuses.indexOf(status ?? 'running')

/**
 * Die Session, nach der die Rückfrage fragt (Q12): eine im Worktree `path`,
 * deren Prozess noch lebt (wie bei laufenden Ticket-Sessions, `liveSession`),
 * die dringendste zuerst. `undefined`: Es läuft dort keine.
 */
export function sessionInWorktree<
  T extends Pick<Session, 'worktree' | 'status' | 'archived'> & Partial<Pick<Session, 'location'>>
>(path: string, sessions: readonly T[]): T | undefined {
  let found: T | undefined
  for (const session of sessions) {
    if (session.worktree !== path || !isLiveSession(session)) continue
    if (!found || urgency(session) < urgency(found)) found = session
  }
  return found
}
