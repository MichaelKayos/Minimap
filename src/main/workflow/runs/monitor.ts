/** Der Laufmonitor einer Umgebung mit allem, was er aus dem Zusammenbau braucht (workflow-board/77). */
import type { AbsolutePath, EventId } from '../../../shared/brands'
import { createRunMonitor, createWorkflowLibrary, projectEvents, type createFastlane } from '../../workflows'
import type { WindowConnection } from '../../ports/connection'
import { fastlaneFeature } from '../fastlane-feature'
import { worktreesOf, type RunParts } from './run-parts'

export type RunMonitor = ReturnType<typeof createRunMonitor>
type MonitorParts = Parameters<typeof createRunMonitor>[0]

/** Was der Monitor von den Umgebungen des Zusammenbaus wissen muss. */
export interface RunSurroundings {
  /** Ob die Umgebung offen ist, mit Fenster oder ohne; nach dem Abbau keine mehr. */
  isOpen(environment: AbsolutePath): boolean
  /** Ein offenes Fenster, das die Umgebung zeigt, wenn möglich ein geladenes. */
  windowOf(environment: AbsolutePath): WindowConnection | undefined
  /** Das neueste Ereignis, das der Hauptprozess sah: Cursor neuer Aktivierungen und Warteknoten. */
  latest(): EventId | undefined
  /** Umgebungen, für die wartende Läufe gemeldet sind, über das Ende ihrer Monitore hinweg (workflow-board/94). */
  awaiting: NonNullable<MonitorParts['awaiting']>
  /** Ein Teil der Ansicht der Umgebung ist anders. */
  changed(environment: AbsolutePath, part: 'runs' | 'triggers'): void
}

type Seat = ReturnType<ReturnType<typeof createFastlane>['seat']>

const sourcesOf = ({ contributions }: RunParts) => ({
  facts: () => contributions?.pullRequestFacts(),
  claims: () => contributions?.pullRequestClaims()
})

/** Der Platz der Umgebung an der Fastlane des Rechners; er bleibt, auch wenn ihr Monitor endet und ein neuer kommt. */
export function laneSeat(
  parts: RunParts,
  fastlane: ReturnType<typeof createFastlane>,
  { isOpen }: Pick<RunSurroundings, 'isOpen'>,
  environment: AbsolutePath
): Seat {
  const { workflowActors: actors, autopilot } = parts
  const halting = actors?.haltTickets
  return fastlane.seat({
    ...sourcesOf(parts),
    environment,
    open: () => isOpen(environment),
    feature: (folder) => fastlaneFeature(parts, environment, folder),
    tickets: halting && autopilot?.ticketLane(environment, halting, () => !actors?.checking?.())
  })
}

export function runMonitor(
  parts: RunParts,
  lane: Seat,
  { isOpen, windowOf, latest, awaiting, changed }: RunSurroundings,
  environment: AbsolutePath
): RunMonitor {
  const { workflowActors: actors, files, feed, board } = parts
  return createRunMonitor({
    ...sourcesOf(parts),
    lane,
    manualRepeat: (ticket) => board?.state.reviewHistory?.record(environment, ticket, 'repeat'),
    environment,
    events: parts.events,
    interceptors: parts.interceptors,
    claimTicket: (ticket) => parts.claimTicket(environment, ticket),
    triggers: {
      ...projectEvents(environment, files, parts.git.workflow),
      refreshTickets: () => board?.watch.refresh(environment),
      latest,
      since: feed?.since,
      accepts: feed?.accepts,
      closed: (event) => parts.closedEvent(event)
    },
    decisions: () => parts.contributions?.workflowDecisions(),
    awaiting,
    sessionActivity: actors?.sessionActivity,
    haltSessions: actors?.haltSessions,
    unattended: (definitions) => actors?.unattended?.(environment, definitions) === true,
    checking: actors?.checking,
    owns: () => isOpen(environment),
    windows: {
      current: () => windowOf(environment),
      shows: (page) =>
        !page.isClosed() &&
        parts.registry
          .environmentPages()
          .some((item) => item.page.id === page.id && item.environment.path === environment)
    },
    data: parts.workflows,
    library: createWorkflowLibrary(
      files,
      environment,
      parts.contributions?.workflowDefinitions,
      worktreesOf(parts, environment)
    ),
    cipher: parts.workflowCipher,
    prepareWorkspace: actors?.prepareWorkspace,
    executors: actors?.executors ?? [],
    authority: actors?.authority ?? (() => ({ allowed: false, connected: false, level: 'read-only' })),
    // Ohne Lauf meldet der Monitor die Aktivierungen.
    runEnded: (run) => parts.contributions?.workflowRunEnded?.(environment, run),
    changed: (runId) => changed(environment, runId ? 'runs' : 'triggers')
  })
}
