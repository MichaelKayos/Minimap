/**
 * Welche Tickets neben einer Fastlane starten (workflows/89). Ist eines der Fastlane dran, starten nur ihre, und nur ihre
 * Arbeit belegt Plätze: Was für sie gerade anhält, soll sie nicht aufhalten. Sonst startet, was nicht warten muss, und was
 * noch angehalten ist, behält seinen Platz.
 */
import type { AutopilotQueue } from '../../shared/autopilot/queue'
import { inHalt } from '../../shared/autopilot/run-halt'
import type { AutopilotRun } from '../../shared/autopilot/runs'
import { occupyingSessions } from '../../shared/autopilot/slots'
import { excluded, freeSlots, startable, type WatchFacts } from '../../shared/autopilot/watch'
import type { Session } from '../../shared/session'
import type { IncrementPlan } from '../ports/increment-plan'
import type { LaneForTickets, LaneTicket } from '../ports/ticket-lane'
import { limitQueue } from './rank-queue'
import { laneTicketOf } from './ticket-lanes'

type TurnOf = LaneForTickets['turnOf']

export const boundTo = (ticket: string, plan: IncrementPlan | undefined): LaneTicket => ({
  ticket,
  branch: plan?.ready.get(ticket)?.binding.branch
})

export function laneStarts(turnOf: TurnOf, plan: IncrementPlan | undefined) {
  const isFirst = (ticket: string) => turnOf(boundTo(ticket, plan)) === 'first'
  const ofLane = (run: AutopilotRun) => turnOf(laneTicketOf(run)) === 'first'

  return {
    /** Ob als Nächstes ein Ticket der Fastlane startet. */
    leads(queue: AutopilotQueue, starts: Parameters<typeof excluded>[0]): boolean {
      const skip = excluded(starts)
      return queue.pickable.some(({ ticket }) => !skip.has(ticket.path) && isFirst(ticket.path))
    },
    /** Die Grenze je Pull Request (`limitQueue`); `leads`: Einem Ticket der Fastlane nimmt nur ihre Arbeit den Platz. */
    limit(
      queue: AutopilotQueue,
      leads: boolean,
      { runs, starting }: { runs: readonly AutopilotRun[]; starting: ReadonlySet<string> },
      checking?: string
    ): AutopilotQueue {
      if (!leads) return limitQueue(queue, plan, runs, starting, checking)
      return limitQueue(queue, plan, runs.filter(ofLane), new Set([...starting].filter(isFirst)), checking)
    },
    /** Was jetzt startet, vorn zuerst, und was mit einem freien Platz starten könnte. */
    next(facts: WatchFacts, { sessions, runs }: { sessions: readonly Session[]; runs: readonly AutopilotRun[] }) {
      const ready = startable(facts)
      const first = ready.filter(isFirst)
      const own = first.length > 0
      const working = (run: AutopilotRun) => sessions.some(({ id }) => id === run.sessionId && facts.running.has(id))
      const returning = (some: readonly AutopilotRun[]) => some.filter((run) => inHalt(run) && !working(run)).length
      const mine = runs.filter(ofLane)
      const taken = own
        ? {
            starting: new Set([...facts.starting].filter(isFirst)),
            settling: facts.settling.filter(({ ticket }) => isFirst(ticket)),
            // Ohne das Zeichen „automatisch“ zählen nur die Sessions der genannten Läufe.
            running: occupyingSessions(
              sessions.map(({ id, status, replaces }) => ({ id, status, replaces, automatic: undefined })),
              { failures: [], runs: mine }
            ),
            pendingStarts: facts.pendingStarts,
            reserved: returning(mine)
          }
        : { ...facts, reserved: (facts.reserved ?? 0) + returning(runs) }
      const allowed = own ? first : ready.filter((ticket) => turnOf(boundTo(ticket, plan)) !== 'later')
      return {
        starts: allowed.slice(0, freeSlots(facts.config, taken)),
        ready: ready.map((ticket) => boundTo(ticket, plan))
      }
    }
  }
}
