/**
 * Die Zeitgrenze eines Laufs (laufgrenzen/05): wann ein Lauf sie erreicht
 * (seine Arbeitszeit steht in `run-clock.ts`), was der Wächter sich von einem
 * begonnenen und einem gescheiterten Stopp merkt, wann er nach
 * Grenzstopps in Folge anhält und welche Tickets er danach nicht selbst holt.
 * Reine Funktionen; Zeit kommt als Parameter. Ausgeführt von
 * `src/main/autopilot/time-limit.ts`.
 */
import * as v from 'valibot'
import { failureSchema, type FailureKind } from '../failure'
import { orUndefined, parsedOr } from '../util/lenient'
import { DEFAULT_TIME_LIMIT, type AutopilotConfig } from './config'
import type { AutopilotQueue, HoldReason } from './queue'
import { clockOf, workedUntil } from './run-clock'

/** Die Arten der Grenze am Lauf (`AutopilotRun.limit`), die Wörter in `status.autopilotLimit`. */
export const AUTOPILOT_LIMITS = ['time'] as const

export type RunLimit = (typeof AUTOPILOT_LIMITS)[number]

/** Ein Lauf, wie die Grenze ihn braucht (`AutopilotRun` aus `runs.ts`). */
interface LimitRun {
  ticket: string
  start: number
  end?: number | undefined
  result: string
  clock?: Parameters<typeof clockOf>[0]['clock']
  /** Nur an einem gescheiterten Start. */
  reason?: string | undefined
}

/** Ein Lauf über der Grenze, dessen Stopp scheiterte: Er bleibt offen, einen zweiten Versuch gibt es nicht von selbst. */
export interface StopFailure {
  ticket: string
  /** Der Start des Laufs; mit dem Ticket sein Schlüssel. */
  start: number
  reason: FailureKind
}

/** `StopFailure` als Schema, für das Gedächtnis und den Vertrag. */
export const stopFailureSchema = v.object({
  ticket: v.string(),
  start: v.number(),
  reason: failureSchema.entries.kind
})

/**
 * Ein begonnener Stopp an der Grenze, gespeichert vor `claude stop` und danach
 * gelöscht: Endet die App dazwischen, schließt die nächste Lesung ihn als
 * Grenzstopp ab, statt den Lauf für hängengeblieben zu halten. `minutes`: die
 * Grenze, die er erreichte.
 */
const beginningStop = v.object({ ticket: v.string(), start: v.number(), minutes: v.number() })

/**
 * Was der Wächter sich zur Grenze merkt: `stopping` die begonnenen Stopps,
 * `stopFailures` Läufe über der Grenze, deren Stopp scheiterte, `limitsSince`
 * das letzte „Fortsetzen“; erst Grenzstopps danach zählen zur Reihe.
 */
export interface RunLimitMemory {
  stopping?: v.InferOutput<typeof beginningStop>[] | undefined
  stopFailures?: StopFailure[] | undefined
  limitsSince?: number | undefined
}

/** Die gespeicherten Felder von `RunLimitMemory`. */
export const storedLimitMemory = {
  stopping: orUndefined(v.array(v.unknown())),
  stopFailures: orUndefined(v.array(v.unknown())),
  limitsSince: orUndefined(v.number())
}

/** Liest `RunLimitMemory`; ein ungültiger Eintrag fällt allein weg, eine leere Liste ganz. */
export function readLimitMemory(stored: {
  stopping?: unknown[] | undefined
  stopFailures?: unknown[] | undefined
  limitsSince?: number | undefined
}): RunLimitMemory {
  const stopping = (stored.stopping ?? []).flatMap((one) => parsedOr(beginningStop, one) ?? [])
  const stopFailures = (stored.stopFailures ?? []).flatMap((one) => parsedOr(stopFailureSchema, one) ?? [])
  return {
    ...(stopping.length > 0 && { stopping }),
    ...(stopFailures.length > 0 && { stopFailures }),
    ...(stored.limitsSince !== undefined && { limitsSince: stored.limitsSince })
  }
}

/** Ist es derselbe Lauf? Je Ticket beginnt höchstens einer zur selben Zeit. */
export const sameRun = (one: Pick<LimitRun, 'ticket' | 'start'>, other: Pick<LimitRun, 'ticket' | 'start'>): boolean =>
  one.ticket === other.ticket && one.start === other.start

/** Die Grenze in Minuten, ab Werk `DEFAULT_TIME_LIMIT`; abschalten lässt sie sich nicht. */
export const limitMinutes = (config: Pick<AutopilotConfig, 'timeLimit'>): number =>
  config.timeLimit ?? DEFAULT_TIME_LIMIT

type TimeLimit = Pick<AutopilotConfig, 'timeLimit'>

/** Dieselbe Grenze in ms, für die Uhr des Laufs. */
export const limitMs = (config: TimeLimit): number => limitMinutes(config) * 60_000

/** Hat der Lauf die Grenze an Arbeitszeit erreicht? */
export const overLimit = (run: LimitRun, config: TimeLimit, now: number): boolean =>
  workedUntil(clockOf(run), now) >= limitMs(config)

/** So lange wartet der Wächter mit der nächsten Lesung, wenn ein Lauf schon über der Grenze ist und er ihn noch nicht stoppen konnte. */
const RECHECK_MS = 60_000

/**
 * Die Fristen für den Wecker des Wächters: je offenem Lauf, dessen Uhr läuft, das Ende seiner Arbeitszeit. Steht die
 * Uhr, gibt es keine; der Wechsel zurück auf *läuft* liest ohnehin neu. Ein gescheiterter Stopp bekommt keine zweite.
 */
export function limitDeadlines(
  runs: readonly LimitRun[],
  config: TimeLimit,
  now: number,
  failed: readonly StopFailure[] = []
): { until: number }[] {
  return runs
    .filter((run) => run.end === undefined && clockOf(run).working && !failed.some((one) => sameRun(one, run)))
    .map((run) => now + limitMs(config) - workedUntil(clockOf(run), now))
    .map((until) => ({ until: until > now ? until : now + RECHECK_MS }))
}

/** Ist noch ein Lauf offen? Dann liest der Wächter auch ausgeschaltet, damit die Grenze gilt. */
export const hasOpenRun = (runs: readonly Pick<LimitRun, 'end'>[]): boolean => runs.some(({ end }) => end === undefined)

/**
 * Wie viele Läufe zuletzt in Folge an der Grenze endeten, nach ihrem Ende
 * geordnet; jedes andere Ergebnis beginnt die Reihe neu. `since`: das letzte
 * „Fortsetzen“, ältere Läufe zählen nicht.
 */
export function limitStreak(runs: readonly LimitRun[], since = -Infinity): number {
  const ended = runs
    .flatMap(({ end, result }) => (end !== undefined && end > since ? [{ end, result }] : []))
    .sort((one, other) => one.end - other.end)
  return ended.length - 1 - ended.findLastIndex(({ result }) => result !== 'limit-stopped')
}

/** Was zurückgehalten wird: Abholbares und Tickets, deren beendete Session die Liste nicht mehr nennt (`unknown`). */
const restartable = ({ reason }: { reason?: HoldReason }): boolean => reason === undefined || reason === 'unknown'

/**
 * Die Warteschlange ohne die Tickets, deren letzter Lauf an der Grenze endete:
 * Sie stehen unter `atLimit`, auch wenn sie noch in der Auslöserspalte sind.
 * Der Wächter startet sie nie selbst, nur „Erneut starten“ (ein neuer Lauf).
 */
export function holdAtLimit(
  queue: AutopilotQueue,
  runs: readonly (LimitRun & { worktree?: string | undefined })[]
): AutopilotQueue {
  const latest = new Map(runs.map((run) => [run.ticket, run]))
  const stopped = new Map([...latest].filter(([, { result }]) => result === 'limit-stopped'))
  const { pickable, held, unpicked } = queue
  const rows: AutopilotQueue['unpicked'] = [...pickable, ...held, ...unpicked]
  const atLimit = rows.filter(restartable).flatMap(({ ticket, worktree: known, reason }) => {
    const run = stopped.get(ticket.path)
    const worktree = known ?? (reason && run?.worktree)
    return run ? [{ ticket, ...(worktree !== undefined && { worktree }) }] : []
  })
  if (!atLimit.length) return queue
  const moved = new Set<string>(atLimit.map(({ ticket }) => ticket.path))
  const others = ({ ticket }: { ticket: { path: string } }) => !moved.has(ticket.path)
  return {
    ...queue,
    pickable: pickable.filter(others),
    held: held.filter(others),
    unpicked: unpicked.filter(others),
    atLimit
  }
}
