import type { IncrementPlan } from '../ports/increment-plan'
import type { TicketStartSettings } from './start-ticket'
import type { AutopilotQueue } from '../../shared/autopilot/queue'
import type { UnattendedStartOutcome } from '../../shared/autopilot/unattended-start'

/** Offene Läufe und bereits zugesagte Starts belegen den PR auch bei einer neuen Rangfolge. */
export function limitQueue(
  queue: AutopilotQueue,
  plan: IncrementPlan | undefined,
  runs: readonly import('../../shared/autopilot/runs').AutopilotRun[],
  starting: ReadonlySet<string>,
  checking?: string
) {
  if (!plan?.limits) return queue
  const left = new Map(plan.limits)
  function take(id: string | undefined) {
    if (!id || !left.has(id)) return true
    const free = left.get(id)!
    left.set(id, free - 1)
    return free > 0
  }
  for (const run of runs) if (run.end === undefined) take(run.pullRequest?.id)
  const owner = (path: string) => plan.ready.get(path)?.binding.id
  for (const path of starting) if (path !== checking) take(owner(path))
  const pickable = queue.pickable.filter(({ ticket }) => {
    if (checking && ticket.path !== checking) return true
    if (!checking && starting.has(ticket.path)) return false
    return take(owner(ticket.path))
  })
  return { ...queue, pickable }
}

/** Eine PR-Freigabe ersetzt für ihre Tickets die pauschale Feature-Markierung.
 * Triage, Auslöserspalte, Blocker und konkurrierende Arbeit hat die Board-Queue bereits geprüft. */
export function rankQueue(queue: AutopilotQueue, plan: IncrementPlan, startingPath?: string): AutopilotQueue {
  if (!plan.managed.size) return queue
  const free = queue.unpicked.filter((row) => !row.reason)
  const byPath = new Map<string, AutopilotQueue['pickable'][number]>(
    [...queue.pickable, ...free].map((row) => [row.ticket.path, row])
  )
  const ranked = []
  for (const path of plan.ready.keys()) {
    const row = byPath.get(path)
    // Die zweite Prüfung sieht bereits die für genau diesen Start angelegte Kopie.
    if (row?.ticket.status === 'ready-for-agent' && (!row.worktree || path === startingPath)) ranked.push(row)
  }
  const scheduled = new Set(ranked.map((row) => row.ticket.path))
  const legacy = queue.pickable.filter((row) => !plan.managed.has(row.ticket.path))
  const omitted = queue.pickable.filter((row) => plan.managed.has(row.ticket.path) && !scheduled.has(row.ticket.path))
  return {
    ...queue,
    pickable: [...ranked, ...legacy],
    unpicked: [...queue.unpicked.filter((row) => !scheduled.has(row.ticket.path)), ...omitted]
  }
}

export function sameTarget(path: string, prior?: IncrementPlan, current?: IncrementPlan) {
  const before = prior?.ready.get(path)?.binding
  const after = current?.ready.get(path)?.binding
  if (!before) return !current?.managed.has(path)
  return (
    after?.id === before.id &&
    after.contextId === before.contextId &&
    after.head === before.head &&
    after.branch === before.branch
  )
}

export async function bindIncrement(
  plan: IncrementPlan | undefined,
  path: string,
  settings: TicketStartSettings,
  launch: (input: { manual: false; settings: TicketStartSettings }) => Promise<UnattendedStartOutcome>
) {
  const assignment = plan?.ready.get(path)
  const result = await launch({
    manual: false,
    settings: assignment ? { ...settings, pullRequest: assignment.binding } : settings
  })
  if (assignment && !('reason' in result)) await assignment.link(result.sessionId).catch(() => false)
}
