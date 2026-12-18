import type { NativeFolders } from '../ports/native-folders'
import type { AbsolutePath } from '../../shared/brands'
/**
 * Baut die Wächter des Autopilots (always-on-agents/04) aus den Teilen des
 * Zusammenbaus. Eigene Datei, damit `compose.ts` nicht wächst. Der Wächter
 * beobachtet nichts selbst: Er hört auf die Meldungen von Board, Worktrees und
 * Sessions. Ein Fenster, dessen Board einen Stand bekommt, hält den Wächter
 * seines Ordners am Leben, bis es schließt oder neu lädt. `autopilotWiring` baut
 * davor den Start ohne Klick (always-on-agents/03, `unattended-start-parts.ts`).
 */
import { createAutopilot, createAutopilotStore, createRunsStore, type UnattendedStart } from '../autopilot'
import type { Worktrees } from '../git'
import type { NativeSessions, Sessions } from '../sessions'
import { ticketClaim } from '../../shared/autopilot/queue'
import { sessionLookup } from '../../shared/workflow/board'
import type { Ticket } from '../../shared/workflow/model'
import { autopilot as contract } from '../../shared/contract/autopilot'
import { pathPlatformFor, sameFolder, type PathPlatform } from '../../shared/path-containment'
import { publish } from '../page/publish'
import type { ScopeOf } from '../page/connection-scope'
import type { AppData } from '../ports/app-data'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import { workflowConfigOf, type Board } from '../workflow'
import { unattendedStartOf, type UnattendedStartParts } from './unattended-start-parts'

interface AutopilotParts {
  platform: Pick<HostPlatform, 'id'>
  appData: AppData
  files: EnvironmentFiles
  start: UnattendedStart
  board: Pick<Board, 'read' | 'watch'>
  worktrees: Pick<Worktrees, 'viewsOf' | 'hasViews' | 'onViewsChanged' | 'ticketWorktree'>
  sessions: Pick<Sessions, 'markAutomatic'>
  activity: ReturnType<typeof autopilotSessions>
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
  /** Ein Stand ging an die Fenster; der Tray der App liest den Autopilot neu (app-rahmen/78). */
  changed?(): void
}

/** Die Wächter und ihre Anmeldungen; der Abbau meldet ab und beendet jeden Wächter. */
function autopilotOf({
  platform,
  appData,
  files,
  start,
  board,
  worktrees,
  sessions,
  activity,
  scopeOf,
  log,
  changed
}: AutopilotParts) {
  const pathPlatform = pathPlatformFor(platform.id)
  const autopilot = createAutopilot({
    start: start.start,
    store: createAutopilotStore(appData, log, pathPlatform),
    runs: createRunsStore(appData, log, pathPlatform),
    workflowConfigOf: (environmentPath) => workflowConfigOf({ appData, files }, environmentPath),
    boardOf: (environmentPath, root) => board.read(environmentPath, root),
    worktreesOf: (environmentPath) =>
      worktrees.hasViews(environmentPath) ? worktrees.viewsOf(environmentPath) : undefined,
    sessionsOf: activity.sessionsOf,
    ticketWorktree: (environmentPath, ticket) => worktrees.ticketWorktree(environmentPath, ticket),
    markAutomatic: (sessionId) => sessions.markAutomatic(sessionId),
    publish: (page, state) => {
      publish(page, contract.changed, state)
      changed?.()
    },
    whenClosed: (page, closed) => void scopeOf(page).own({ dispose: closed }),
    now: Date.now,
    platform: pathPlatform,
    log
  })
  const listeners: Disposable[] = [
    board.watch.onSnapshot((environmentPath, page) => autopilot.attach(environmentPath, page)),
    worktrees.onViewsChanged((environmentPath) => autopilot.touch(environmentPath)),
    // Bei jedem Lesen der Liste; der Wächter liest nur bei geändertem Fingerabdruck (Q47).
    activity.onListed((environmentPath) => void autopilot.sessionsListed(environmentPath))
  ]
  return {
    autopilot,
    dispose(): void {
      for (const listener of listeners) listener.dispose()
      autopilot.dispose()
    }
  }
}

/** Was Start ohne Klick und Wächter gemeinsam brauchen; die Teile, die beide anders lesen, stehen in `AutopilotOwners`. */
type SharedParts = { nativeFolders: NativeFolders } & Omit<
  UnattendedStartParts,
  'sessionIdOf' | 'markAutomatic' | 'board' | 'worktrees'
> &
  Omit<AutopilotParts, 'start' | 'board' | 'worktrees' | 'sessions' | 'activity'>

/** Nur die aktuelle, erneut geprüfte Arbeitskopie darf einen weiteren Schreiber bekommen. */
export async function reserveAutomaticFolder(
  folders: NativeFolders,
  root: AbsolutePath,
  cwd: AbsolutePath,
  platform: PathPlatform
) {
  const list = await folders.list(root)
  if ('reason' in list) return
  const folder = list.value.find((item) => sameFolder(item.path, cwd, platform))
  if (!folder || folder.busy) return
  const lease = await folders.claim(root, folder.key, true)
  if ('reason' in lease) return
  if (sameFolder(lease.value.path, cwd, platform)) return lease.value
  lease.value.dispose()
}

/** Board, Sessions und Worktrees, aus denen Start und Wächter je ihren Teil nehmen. */
interface AutopilotOwners {
  board: AutopilotParts['board'] & { state: UnattendedStartParts['board'] }
  sessions: AutopilotParts['sessions'] &
    Pick<Sessions, 'sessionIdOfAttachId' | 'environmentSessions' | 'statusKnown' | 'onListed' | 'holdBackground'>
  nativeSessions: Pick<NativeSessions, 'overview'>
  worktrees: AutopilotParts['worktrees'] & UnattendedStartParts['worktrees']
}

/** Keine eigene Sessionliste. Nach der Terminalabfrage gilt jeweils der aktuelle Stand der nativen Chats. */
export function autopilotSessions(
  terminal: Pick<Sessions, 'environmentSessions' | 'statusKnown' | 'onListed'>,
  native: Pick<NativeSessions['overview'], 'list' | 'onChanged'>
) {
  async function sessionsOf(root: AbsolutePath, fresh = false, verify?: () => Promise<boolean>) {
    if (!terminal.statusKnown()) return undefined
    const listed = await terminal.environmentSessions(root, { fresh })
    if (verify && !(await verify())) return undefined
    const overview = native.list(root)
    if (overview.unavailable || !terminal.statusKnown()) return undefined
    const rows = [...listed, ...overview.sessions]
    // Zwei Anbieter mit derselben ID erlauben keine eindeutige Zuordnung.
    if (new Set(rows.map(({ id }) => id)).size !== rows.length) return undefined
    return rows
  }
  function onListed(listener: (root: AbsolutePath) => void) {
    const terminals = terminal.onListed(listener)
    const chats = native.onChanged(listener)
    return {
      dispose() {
        terminals.dispose()
        chats.dispose()
      }
    }
  }
  async function ticketAvailable(root: AbsolutePath, ticket: Ticket, verify?: () => Promise<boolean>) {
    if (!ticket.sessions.length) return verify?.() ?? true
    // Nach der langsamen Terminalabfrage die Dateien prüfen und zuletzt synchron die Chats lesen.
    const sessions = await sessionsOf(root, true, verify)
    return !!sessions && !ticketClaim(ticket, sessionLookup(sessions))
  }
  return { sessionsOf, onListed, ticketAvailable }
}

/**
 * Der Start ohne Klick (always-on-agents/03) mit denselben Teilen wie der Start
 * aus dem Dialog, dazu die Wächter (`autopilotOf`). `expose`: nur der E2E-Einstieg.
 */
export function autopilotWiring(
  parts: SharedParts,
  { board, sessions, nativeSessions, worktrees }: AutopilotOwners,
  expose?: (start: UnattendedStart) => void
) {
  const { nativeFolders, ...shared } = parts
  const activity = autopilotSessions(sessions, nativeSessions.overview)
  const start = unattendedStartOf({
    ...shared,
    ticketAvailable: activity.ticketAvailable,
    claimAutomationFolder: (root, cwd) =>
      reserveAutomaticFolder(nativeFolders, root, cwd, pathPlatformFor(parts.platform.id)),
    board: board.state,
    worktrees,
    sessionIdOf: sessions.sessionIdOfAttachId,
    holdBackground: sessions.holdBackground,
    markAutomatic: sessions.markAutomatic
  })
  expose?.(start)
  return autopilotOf({ ...parts, start, board, worktrees, sessions, activity })
}
