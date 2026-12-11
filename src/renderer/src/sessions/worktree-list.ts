/**
 * Was der Reiter „Worktrees“ und die Worktree-Ansicht zeigen
 * (worktree-management/09, Spec „Anzeige und Verwaltung“, Runde 3): die
 * Reihenfolge der Worktrees, die Sessions eines Worktrees und welche davon im
 * Reiter stehen. Reine Funktionen.
 */
import { listed } from '../../../shared/explorer-delete'
import { cleanUpOffered } from '../../../shared/git/worktree-cleanup'
import { removeOffered } from '../../../shared/git/worktree-remove'
import { worktreeRootOf, type WorktreeOwner, type WorktreeView } from '../../../shared/git/worktrees'
import type { PathPlatform } from '../../../shared/path-containment'
import type { Session } from '../../../shared/session'
import { isClosed } from '../../../shared/workflow/board'
import type { Ticket } from '../../../shared/workflow/model'
import { rasterRank } from './raster-tiles'

/** So viele Sessions stehen je Worktree im Reiter; den Rest nennt „+n“. */
const PREVIEW_SESSIONS = 2

/**
 * Neueste zuerst, nach der Zeit, zu der Minimap den Worktree zuerst sah; bei
 * gleicher Zeit wie Git sie nennt. Der Zustand ändert die Reihenfolge nie, nur
 * den Abschnitt: Zusammengeführte stehen gesammelt darunter
 * („Zusammengeführt (n)“).
 */
export function worktreeSections(worktrees: readonly WorktreeView[]): {
  open: WorktreeView[]
  merged: WorktreeView[]
} {
  const ordered = worktrees.toSorted((a, b) => b.since - a.since)
  return {
    open: ordered.filter(({ state }) => state?.kind !== 'merged'),
    merged: ordered.filter(({ state }) => state?.kind === 'merged')
  }
}

/**
 * Die Sessions, die im Worktree `path` arbeiten, ohne archivierte; `null` heißt
 * Hauptordner, ohne die aus entfernten Worktrees (worktree-management/11).
 */
export function sessionsIn(sessions: readonly Session[] | undefined, path: string | null): Session[] {
  return (sessions ?? []).filter(
    (session) => !session.archived && !session.worktreeRemoved && (session.worktree ?? null) === path
  )
}

/**
 * Die Terminals im Ordner `path` wie bei `sessionsIn`: Ein Terminal gehört zum
 * innersten Worktree seines Startordners (`roots`), sonst zum Hauptordner
 * (`null`). Solange sein Ordner noch nicht bekannt ist, gilt der Worktree, in
 * dem es starten soll (`worktree`, „Im Terminal öffnen“, worktree-management/22),
 * ohne ihn der Hauptordner.
 */
export function shellsIn<T extends { folder?: string | undefined; worktree?: string | undefined }>(
  shells: readonly T[],
  path: string | null,
  roots: readonly string[],
  platform: PathPlatform
): T[] {
  return shells.filter((shell) => {
    const folder = shell.folder ?? shell.worktree
    return (folder === undefined ? null : (worktreeRootOf(folder, roots, platform) ?? null)) === path
  })
}

/**
 * Die Sessions im Reiter: höchstens zwei, die dringendste zuerst wie im Raster,
 * bei gleichem Status die zuletzt aktive. `more`: so viele stehen nur in der
 * Ansicht des Worktrees.
 */
export function sessionPreview(sessions: readonly Session[]): { shown: Session[]; more: number } {
  const ordered = sessions.toSorted(
    (a, b) => rasterRank(a.status) - rasterRank(b.status) || b.lastActivity - a.lastActivity
  )
  return listed(ordered, PREVIEW_SESSIONS)
}

/**
 * Der Besitzer, wie der Reiter ihn nennt: das Feature mit seinem Titel, beim
 * Ticket dazu die Nummer wie am Board („#12“). `undefined` ohne Besitzer (freie Session).
 */
export function ownerParts(
  owner: WorktreeOwner,
  featureTitle: (id: string) => string | undefined
): { feature: string; number?: string } | undefined {
  if (owner.kind === 'none') return undefined
  const feature = featureTitle(owner.feature) || owner.feature
  return owner.kind === 'ticket' ? { feature, number: `#${owner.number}` } : { feature }
}

/**
 * Ist das Ticket, dem der Worktree gehört, im Board geschlossen
 * (worktree-management/24, Q17)? Das Board zeigt schon die Fassung aus dem
 * Worktree (worktree-management/12). Die Nummer zählt wie dort als Zahl
 * („4“ ist „04“); archiviert zählt nicht. Ohne Ticket als Besitzer nie.
 */
export function ticketDone(
  owner: WorktreeOwner,
  tickets: readonly Pick<Ticket, 'feature' | 'number' | 'status'>[]
): boolean {
  if (owner.kind !== 'ticket') return false
  const own = tickets.find(
    (ticket) => ticket.feature === owner.feature && Number(ticket.number) === Number(owner.number)
  )
  return !!own && isClosed(own)
}

/**
 * „Worktree entfernen …“ anbieten (worktree-management/17, Q36): sauber oder
 * voraus, keine Session läuft darin und kein Terminal ist darin offen
 * (`openShells`, worktree-management/22).
 */
export function folderRemovable(
  worktree: Pick<WorktreeView, 'state'>,
  running: readonly Session[],
  openShells = 0
): boolean {
  return removeOffered(worktree.state, running.length + openShells)
}

/**
 * „Aufräumen“ anbieten (Q17): zusammengeführt, also auch sauber, und keine
 * Session läuft darin (`cleanUpOffered`); auch kein Terminal ist darin offen
 * (`openShells`, worktree-management/22).
 */
export function cleanable(worktree: Pick<WorktreeView, 'state'>, running: readonly Session[], openShells = 0): boolean {
  return cleanUpOffered(worktree.state, running.length + openShells)
}
