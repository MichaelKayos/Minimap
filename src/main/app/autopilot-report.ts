import type { AutopilotView, AutopilotRunView, RunOutcome } from '../../shared/autopilot/runs'
import { messages } from '../../shared/i18n/current'

type EventName =
  | 'git'
  | 'claude'
  | 'auth'
  | 'trust'
  | 'ready'
  | 'picked'
  | 'started'
  | 'result'
  | 'fetched'
  | 'advanced'
  | 'offline'
  | 'cleaned'
  | 'locked'
  | 'unavailable'
  | 'invalid'
  | 'stopped'
export interface CommandEvent {
  event: EventName
  ticket?: string
  result?: RunOutcome
}
export function eventLine(value: CommandEvent, json: boolean) {
  if (json) return JSON.stringify({ version: 1, ...value })
  const words = messages().status
  return [
    words.autopilotCli[value.event],
    value.ticket?.replace(/[\r\n]/g, ' '),
    value.result && words.autopilotRun[value.result]
  ]
    .filter(Boolean)
    .join(' · ')
}

const key = (run: AutopilotRunView) => JSON.stringify([run.ticket, run.start])
/** Vorhandene Läufe beim Start nicht erneut melden. */
export function reportRuns(initial: readonly AutopilotRunView[], emit: (event: CommandEvent) => void) {
  let previous = new Map(initial.map((run) => [key(run), run]))
  let picking = new Set<string>()
  return ({ starting, runs }: Pick<AutopilotView, 'starting' | 'runs'>) => {
    for (const ticket of starting) if (!picking.has(ticket)) emit({ event: 'picked', ticket })
    const announced = new Set([...picking, ...starting])
    for (const run of runs) reportChange(run, previous.get(key(run)), announced, emit)
    previous = new Map(runs.map((run) => [key(run), run]))
    picking = new Set(starting)
  }
}

function reportChange(
  run: AutopilotRunView,
  old: AutopilotRunView | undefined,
  announced: Set<string>,
  emit: (event: CommandEvent) => void
) {
  const { ticket, result } = run
  if (!old) reportStart(run, announced, emit)
  if (old?.result !== result && result !== 'running') emit({ event: 'result', ticket, result })
  if (run.cleanedAt !== old?.cleanedAt && run.cleanedAt !== undefined) emit({ event: 'cleaned', ticket })
}

function reportStart(
  { ticket, sessionId }: AutopilotRunView,
  announced: Set<string>,
  emit: (event: CommandEvent) => void
) {
  if (!announced.has(ticket)) emit({ event: 'picked', ticket })
  if (sessionId) emit({ event: 'started', ticket })
}
