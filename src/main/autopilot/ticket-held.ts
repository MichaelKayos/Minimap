import { remoteClaimOn, type RemoteClaim } from '../../shared/autopilot/queue'
import { ticketsInHalt } from '../../shared/autopilot/run-halt'
import { reservedSlots } from '../../shared/autopilot/slots'
import { SETTLE_MS } from '../../shared/autopilot/watch'
import type { AbsolutePath } from '../../shared/brands'
import { ticketWorktreeAmong } from '../../shared/git/worktree-preselect'
import { folderKey } from '../../shared/path-containment'
import type { Session } from '../../shared/session'
import { isLiveSession, sessionLookup, workingIds } from '../../shared/workflow/board'
import { ticketLocation } from '../../shared/workflow/markdown'
import type { WorkflowSnapshot } from '../../shared/workflow/model'
import { goesOnIn, ticketClaim, ticketKey } from '../../shared/workflow/ticket-claim'
import { foreignStarts } from './foreign-starts'
import { awaitedSessions } from './start-selection'
import type { AutopilotDependencies } from './watcher-dependencies'
import { waitsOf } from './watcher-read'

type HeldParts = Pick<
  AutopilotDependencies,
  'store' | 'runs' | 'workflowConfigOf' | 'boardOf' | 'worktreesOf' | 'sessionsOf' | 'chatsOf' | 'now' | 'platform'
> &
  Parameters<typeof waitsOf>[0]

/** Die Sessions, die der Autopilot für das Ticket startete: aus offenen Läufen und Fehlstarts, deren Session läuft. */
function startedSessions({ store, runs }: HeldParts, root: AbsolutePath, same: (ticket: string) => boolean) {
  const open = runs.runs(root).filter((run) => same(run.ticket) && run.end === undefined)
  const failed = store.memory(root).failures.filter((one) => same(one.ticket))
  return [...open.map(({ sessionId, start: at }) => ({ sessionId, at })), ...failed].flatMap(({ sessionId, at }) =>
    sessionId === undefined ? [] : [{ sessionId, at }]
  )
}

/** Ob ein anderer Pfad dieses Ticket meint (`ticketKey`). */
function sameTicket({ platform }: HeldParts, root: AbsolutePath, ticket: string) {
  const key = ticketKey(root, ticket, platform)
  return (other: string) => ticketKey(root, other, platform) === key
}

/** Der Worktree des Tickets, wenn die Worktrees schon gemeldet sind. */
function worktreeOf({ worktreesOf }: HeldParts, root: AbsolutePath, ticket: string) {
  const location = ticketLocation(ticket)
  return location && ticketWorktreeAmong(worktreesOf(root) ?? [], location)
}

type State = 'free' | 'held' | 'unknown'

/** Der Stand auf diesem Rechner, dazu Ticket und Sessions, wie das Board und die Liste sie nannten. */
async function heldHere(
  deps: HeldParts,
  root: AbsolutePath,
  { ticket, board, withoutClaude }: { ticket: string; board: WorkflowSnapshot; withoutClaude: () => Promise<boolean> }
): Promise<{ state: State; sessions?: readonly Session[] }> {
  const same = sameTicket(deps, root, ticket)
  if (ticketsInHalt(deps.runs.runs(root)).some(same)) return { state: 'held' }
  const now = deps.now()
  // `claude --bg` lief, die Session ist noch nicht gefunden.
  const failures = deps.store.memory(root).failures.filter((failed) => same(failed.ticket))
  if (reservedSlots(failures, now) > 0) return { state: 'held' }
  const listing = board.tickets.find(({ path }) => same(path))
  const linked = listing ? workingIds(listing) : []
  const started = startedSessions(deps, root, same)
  const worktree = worktreeOf(deps, root, ticket)
  if (!linked.length && !started.length && !worktree) return { state: 'free' }
  const listed = await deps.sessionsOf(root, true)
  // Nach der Liste: Was sie beendet nennt, kann sich kurz davor angemeldet haben.
  const awaited = awaitedSessions(await waitsOf(deps, root))
  const sessions = listed ?? ((await withoutClaude()) ? deps.chatsOf(root) : undefined)
  if (!sessions) return { state: 'unknown' }
  const find = sessionLookup(sessions)
  const own = started.filter(({ sessionId, at }) => find(sessionId) || now < at + SETTLE_MS)
  const all = { sessions: [...linked, ...own.map(({ sessionId }) => sessionId)] }
  if (ticketClaim(all, find, awaited)) return { state: 'held' }
  const inside = worktree && folderKey(worktree.path, deps.platform)
  const alive = sessions.some(
    (session) =>
      (isLiveSession(session) || goesOnIn(session, awaited)) &&
      !!session.worktree &&
      folderKey(session.worktree, deps.platform) === inside
  )
  return { state: alive ? 'held' : 'free', sessions }
}

/** Was `ticketHolder` vom Wächter braucht: seinen letzten Stand, ohne selbst zu holen oder die Sperre zu fragen. */
interface WatcherKnowledge {
  /** Der beobachtete Ordner mit den zuletzt geholten Ansprüchen anderer Rechner; veraltet, solange er aus ist. */
  folder(root: AbsolutePath): { readonly on: boolean; readonly sync: { claims(): readonly RemoteClaim[] } } | undefined
  /** Hält ein anderer Prozess die Sperre des Ordners (ADR 0030 „Minimap ohne Fenster“)? */
  elsewhere(root: AbsolutePath): boolean
}

/**
 * Wer hält das Ticket (workflows/28)? Für andere Wege, die es starten wollen, nach denselben Regeln wie die
 * Warteschlange. Erst dieser Rechner (`ticketClaim`): eine verknüpfte Session, die eines Laufs des Autopiloten oder
 * eine lebende im Worktree des Tickets. `unknown`, solange der Status der Sessions nicht bekannt ist und eine das
 * Ticket halten könnte; ohne Claude auf dem Rechner (`withoutClaude`) zählen allein die Chats der App. Eine Session,
 * die die Liste noch nicht nennt, zählt `SETTLE_MS` lang; danach gibt es sie nicht mehr, und ein offener Lauf sperrt
 * nicht ewig. Hält hier niemand das Ticket, zählen der Anspruch eines anderen Rechners (`remote`, `remoteClaimOn`) und
 * ein Autopilot in einem anderen Prozess, der es gerade starten könnte (`headless`, `foreignStarts`).
 */
export function ticketHolder(deps: HeldParts, known: WatcherKnowledge) {
  const starts = foreignStarts(deps, known.elsewhere)
  return async (
    root: AbsolutePath,
    ticket: string,
    withoutClaude: () => Promise<boolean>
  ): Promise<State | 'remote' | 'headless'> => {
    const workflow = await deps.workflowConfigOf(root)
    const board = await deps.boardOf(root, workflow.root)
    const { state, sessions = [] } = await heldHere(deps, root, { ticket, board, withoutClaude })
    const listed = board.tickets.find(({ path }) => sameTicket(deps, root, ticket)(path))
    if (state !== 'free' || !listed) return state
    const folder = known.folder(root)
    // Ausgeschaltet holt der Autopilot nicht: Ein alter Anspruch bliebe sonst für immer stehen.
    const claims = folder?.on ? folder.sync.claims() : []
    const worktrees = deps.worktreesOf(root)
    // Ohne gemeldete Worktrees bleibt offen, ob der Branch zu einem von hier gehört.
    if (remoteClaimOn(listed, { claims, worktrees: worktrees ?? [] })) return worktrees ? 'remote' : 'unknown'
    return starts.mayStart(root, listed, { workflow, board, sessions }) ? 'headless' : 'free'
  }
}
