import type { AutopilotView, AutopilotRunView, RunOutcome } from '../../shared/autopilot/runs'
import { runWord } from '../../shared/autopilot/run-word'
import type { AccountStop } from '../../shared/cli-calls/types'
import { localeOf } from '../../shared/i18n'
import { messages, processLanguage } from '../../shared/i18n/current'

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
  | 'limited'
export interface CommandEvent {
  event: EventName
  ticket?: string
  result?: RunOutcome
  /** Welche Grenze den Lauf beendete, nur mit `limit-stopped` (laufgrenzen/05). */
  limit?: AutopilotRunView['limit']
  /** Bei `limited`: bis wann das Limit des Kontos gilt (ms seit 1970); ohne Zeitpunkt fehlt es (mehrere-konten/10). */
  until?: number
  /** Bei `auth`: Es liegt am Standardkonto des Ordners selbst, nicht an seiner Anmeldung (mehrere-konten/08). */
  account?: AccountStop
}

/** „Limit bis 24.12., 14:00“; ein Protokoll liest man auch später, daher immer mit Datum. */
function limitText(until: number | undefined) {
  const words = messages().status.limit
  if (until === undefined) return words.open
  const format = new Intl.DateTimeFormat(localeOf[processLanguage()], { dateStyle: 'short', timeStyle: 'short' })
  return words.until(format.format(until))
}

export function eventLine(value: CommandEvent, json: boolean) {
  if (json) return JSON.stringify({ version: 1, ...value })
  const { status: words, failures } = messages()
  return [
    value.account ? failures.refusals[value.account] : words.autopilotCli[value.event],
    value.ticket?.replace(/[\r\n]/g, ' '),
    value.result && runWord(words, { result: value.result, limit: value.limit }),
    value.event === 'limited' && limitText(value.until)
  ]
    .filter(Boolean)
    .join(' · ')
}

const key = (run: AutopilotRunView) => JSON.stringify([run.ticket, run.start])
/** Vorhandene Läufe beim Start nicht erneut melden. */
export function reportRuns(initial: readonly AutopilotRunView[], emit: (event: CommandEvent) => void) {
  let previous = new Map(initial.map((run) => [key(run), run]))
  let picking = new Set<string>()
  let waiting = ''
  let need: AutopilotView['account']
  return ({ starting, runs, limit, account }: Pick<AutopilotView, 'starting' | 'runs' | 'limit' | 'account'>) => {
    const wait = JSON.stringify(limit) ?? ''
    if (limit && wait !== waiting) emit({ event: 'limited', ...limit })
    waiting = wait
    if (account && account !== need) emit({ event: 'auth', ...(account !== 'signed-out' && { account }) })
    need = account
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
  const { ticket, result, limit } = run
  if (!old) reportStart(run, announced, emit)
  if (old?.result !== result && result !== 'running') emit({ event: 'result', ticket, result, ...(limit && { limit }) })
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
