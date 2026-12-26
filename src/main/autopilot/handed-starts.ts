/**
 * Der Start eines Tickets aus einem übergebenen Pull Request (remote-control/24) neben den eigenen des Ordners: Er belegt
 * einen Platz, solange er vorbereitet, und beginnt nichts, was hier schon läuft oder ein Workflow hält.
 */
import { isOpenRun } from '../../shared/autopilot/runs'
import type { AbsolutePath } from '../../shared/brands'
import { reserveTicket, type folderStarts, type LaunchOutcome } from './folder-starts'
import { handedWatch, type HandedPullDependencies } from './handed-pulls'
import type { TicketStartSettings } from './start-ticket'
import type { AutopilotDependencies } from './watcher-dependencies'

export const handedStart =
  (
    deps: Pick<AutopilotDependencies, 'claimTicket' | 'now' | 'start' | 'runs'>,
    startsOf: ReturnType<typeof folderStarts>
  ) =>
  async (root: AbsolutePath, ticket: string, settings: TicketStartSettings): Promise<LaunchOutcome> => {
    const starts = startsOf(root)
    const running = deps.runs.runs(root).some((run) => run.ticket === ticket && isOpenRun(run))
    if (running || starts.starting.has(ticket)) return { reason: 'workflow' }
    const claim = reserveTicket(deps, starts, root, ticket)
    if ('reason' in claim) return claim
    starts.starting.add(ticket)
    try {
      return await deps.start(root, ticket, settings)
    } finally {
      starts.starting.delete(ticket)
      claim.dispose()
    }
  }

/** Die übergebenen Pull Requests des Wächters; ohne GitHub keine. */
export const handedWork = (
  parts: Parameters<typeof handedStart>[0] &
    Omit<Parameters<typeof handedWatch>[1], 'start'> & { handed?: HandedPullDependencies | undefined },
  startsOf: ReturnType<typeof folderStarts>
) => parts.handed && handedWatch(parts.handed, { ...parts, start: handedStart(parts, startsOf) })
