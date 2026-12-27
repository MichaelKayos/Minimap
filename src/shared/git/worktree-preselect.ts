/**
 * Vorauswahl und Rückfrage beim Start einer Session (worktree-management/05,
 * Spec Q2, Q9, Q12): An jedem Einstieg ist der Worktree des Tickets
 * vorausgewählt, sonst der des Features, sonst ein neuer, wenn die
 * Voreinstellung des Ordners an ist, sonst keiner; unter mehreren nach der
 * Regel, nach der auch der Autopilot wählt (Q48). Läuft im gewählten
 * Worktree schon eine Session, startet Minimap trotzdem (ADR 0024). Reine
 * Funktionen; Fälle in `fixtures/git/worktree-preselect.json`.
 */
import { columnOf, isClosed, isOpenWork, isReviewColumn } from '../workflow/board'
import type { Ticket, WorkflowConfig } from '../workflow/model'
import { compareText } from '../util/compare'
import { slugOf } from './new-worktree'
import { worktreeName, type WorktreeOwner, type WorktreeView } from './worktrees'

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

/** Gehört der Worktree mit diesem Besitzer dem Ticket? Auch für den Autopiloten (`ticketWorktreeAmong`). */
export function ownsTicket(owner: WorktreeOwner, ticket: { feature: string; number: string }): boolean {
  return (
    owner.kind === 'ticket' && sameFeature(owner.feature, ticket.feature) && sameNumber(owner.number, ticket.number)
  )
}

/** Was die Wahl eines Worktrees braucht; `state` fehlt, wo niemand nachsah. */
type Candidate = Pick<WorktreeView, 'path' | 'owner' | 'since'> & { state?: WorktreeView['state'] }

const missing = (worktree: Candidate): number => Number(worktree.state?.kind === 'missing')

/**
 * Die eine Regel für die Wahl unter mehreren passenden Worktrees (Q48), für den
 * Dialog „Session starten“, die Warteschlange und den Start ohne Klick: einer
 * mit Ordner vor einem fehlenden, dann der neueste (`since`: wann Minimap ihn
 * zuerst sah), bei gleicher Zeit nach Name und Pfad, damit alle denselben
 * wählen. Einer, dessen Ordner fehlt, nur, wenn es keinen anderen gibt.
 */
function preferredOf<T extends Candidate>(
  worktrees: readonly T[],
  fits: (owner: WorktreeOwner) => boolean
): T | undefined {
  return worktrees
    .filter(({ owner }) => fits(owner))
    .sort(
      (a, b) =>
        missing(a) - missing(b) ||
        b.since - a.since ||
        compareText(worktreeName(a.path), worktreeName(b.path)) ||
        compareText(a.path, b.path)
    )[0]
}

/**
 * Der Worktree des Tickets für den Autopiloten (always-on-agents/02, 03, 13):
 * nach der Regel von `preferredOf`. Die Warteschlange und der Start ohne Klick
 * wählen so gleich wie der Dialog „Session starten“; fehlt der Ordner des
 * gewählten, entscheidet der Aufrufer (`worktree-missing`).
 */
export function ticketWorktreeAmong<T extends Candidate>(
  worktrees: readonly T[],
  ticket: { feature: string; number: string }
): T | undefined {
  return preferredOf(worktrees, (owner) => ownsTicket(owner, ticket))
}

function ownsFeature(owner: WorktreeOwner, feature: string): boolean {
  return owner.kind === 'feature' && sameFeature(owner.feature, feature)
}

/** Wie weit das Ticket eines Worktrees ist: offen, in einer Prüfspalte oder geschlossen. */
export type TicketProgress = 'open' | 'review' | 'done'

/**
 * Wie weit das Ticket, dem der Worktree gehört, im Board ist
 * (worktree-management/24, 28, Q17, Q46). Das Board zeigt schon die Fassung aus
 * dem Worktree (worktree-management/12). Dieselbe Zuordnung wie die Vorauswahl
 * (`ownsTicket`): das Feature über seinen Slug, die Nummer als Zahl („4“ ist
 * „04“). `undefined` ohne Ticket als Besitzer, bei einem, das das Board nicht
 * kennt, und bei archivierten und `wontfix`: Die sind weder offen noch erledigt.
 * Ohne `config` ist keine Spalte eine Prüfspalte. Einmal je Stand des Boards
 * gebaut; unter gleichen Schlüsseln zählt das erste Ticket.
 */
export function ticketProgressLookup(
  tickets: readonly ProgressTicket[],
  config: WorkflowConfig | undefined
): (owner: WorktreeOwner) => TicketProgress | undefined {
  const known = new Map<string, ProgressTicket>()
  for (const ticket of tickets) {
    const key = ticketKey(ticket)
    if (key !== undefined && !known.has(key)) known.set(key, ticket)
  }
  return (owner) => {
    const key = owner.kind === 'ticket' ? ticketKey(owner) : undefined
    const own = key === undefined ? undefined : known.get(key)
    return own && progressOf(own, config)
  }
}

type ProgressTicket = Pick<Ticket, 'feature' | 'number' | 'status' | 'stage'>

/** Gleich genau dann, wenn `ownsTicket` zustimmt; ohne lesbare Nummer gehört ein Ticket niemandem. */
function ticketKey({ feature, number }: { feature: string; number: string }): string | undefined {
  const value = Number.parseInt(number, 10)
  return Number.isNaN(value) ? undefined : `${value}/${slugOf(feature)}`
}

function progressOf(ticket: ProgressTicket, config: WorkflowConfig | undefined): TicketProgress | undefined {
  if (isClosed(ticket)) return 'done'
  if (!isOpenWork(ticket)) return undefined
  return config && isReviewColumn(columnOf(ticket, config), config) ? 'review' : 'open'
}

/** Fehlt der Ordner oder ist er zusammengeführt (auch mit Squash), steht ein Worktree nicht zur Wahl. */
const selectable = (state: WorktreeView['state'] | undefined): boolean =>
  state?.kind !== 'missing' && state?.kind !== 'merged'

/**
 * Der Ordner des Worktrees, der passt, nach `preferredOf`; einer, dessen Ordner
 * fehlt, steht nicht zur Wahl, ein zusammengeführter (auch mit Squash) ebenso
 * nicht: Eine neue Session darin sperrte sein Aufräumen wieder (worktree-management/20).
 */
function existingOf(worktrees: readonly Candidate[], fits: (owner: WorktreeOwner) => boolean): string | undefined {
  return preferredOf(
    worktrees.filter(({ state }) => selectable(state)),
    fits
  )?.path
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
    (ticket && existingOf(worktrees, (owner) => ownsTicket(owner, ticket))) ??
    (feature === undefined ? undefined : existingOf(worktrees, (owner) => ownsFeature(owner, feature)))
  if (path !== undefined) return { kind: 'existing', path }
  return preferNew ? { kind: 'new' } : { kind: 'none' }
}
