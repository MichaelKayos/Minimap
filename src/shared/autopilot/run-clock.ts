/**
 * Die Arbeitszeit eines Laufs (laufgrenzen/05): Gegen die Zeitgrenze läuft nur
 * die Zeit, in der seine Session *läuft*. Wartet sie auf die Person oder auf
 * eine Entscheidung oder ist sie frei, steht die Uhr. Gespeichert am Lauf, also
 * auch über einen Neustart. Reine Funktionen; Zeit kommt als Parameter.
 *
 * Eine Spanne zwischen zwei Lesungen zählt nach dem Stand an ihrem Anfang; bei
 * offenem Fenster liest der Wächter bei jedem Wechsel. War dazwischen kein
 * Fenster offen, ist der Wechsel unbekannt: Arbeitet die Session danach noch,
 * zählt die Spanne ganz; wartet sie, zählt sie nur bis zu ihrer letzten Aktivität.
 */
import * as v from 'valibot'
import type { Session } from '../session'
import { sessionLookup } from '../workflow/board'

/** Bis `at` gearbeitet: `worked` ms; seither läuft die Uhr (`working`) oder steht. */
export const runClockSchema = v.object({
  worked: v.pipe(v.number(), v.minValue(0)),
  at: v.number(),
  working: v.boolean()
})

type RunClock = v.InferOutput<typeof runClockSchema>

/** Ein Lauf, wie die Uhr ihn braucht (`AutopilotRun` aus `runs.ts`). */
interface ClockRun {
  start: number
  end?: number | undefined
  sessionId?: string | undefined
  clock?: RunClock | undefined
  halt?: object | undefined
}

type ClockSession = Pick<Session, 'id' | 'status' | 'lastActivity'> & Partial<Pick<Session, 'replaces'>>

interface ClockReading {
  sessions: readonly ClockSession[]
  deciding: readonly string[]
  /** Wann die Lesung begann: Läufe, die danach starteten, sieht sie noch nicht. */
  seenSince: number
  /** Seit wann ein Fenster den Ordner ohne Unterbrechung zeigt. */
  watchedSince: number
  /** Die Zeitgrenze in ms. */
  limit: number
  now: number
}

/** Ohne gespeicherte Uhr zählt die Zeit ab dem Start. */
export const clockOf = ({ clock, start }: Pick<ClockRun, 'clock' | 'start'>): RunClock =>
  clock ?? { worked: 0, at: start, working: true }

export const workedUntil = ({ worked, at, working }: RunClock, now: number): number =>
  worked + (working ? Math.max(0, now - at) : 0)

/**
 * Der erste Blick auf einen Lauf ohne Uhr, aus einem Verlauf von vor dieser
 * Regel: Die Zeit seit dem Start zählt, höchstens aber die halbe Grenze. Wie viel
 * davon Warten war, ist unbekannt; so bleibt ihm mindestens die andere Hälfte.
 */
const firstClock = (run: ClockRun, working: boolean, { limit, now }: ClockReading): RunClock => ({
  worked: Math.min(workedUntil(clockOf(run), now), limit / 2),
  at: now,
  working
})

function nextClock(run: ClockRun, session: ClockSession, reading: ClockReading): RunClock | undefined {
  const { deciding, watchedSince, now } = reading
  const waits = deciding.some((id) => id === session.id || id === run.sessionId)
  const working = session.status === 'running' && !waits
  const { clock } = run
  if (!clock) return firstClock(run, working, reading)
  // Die Uhr des Rechners ging zurück: ab jetzt weiter, sonst stünde der Lauf, bis sie `at` wieder erreicht.
  if (clock.at > now) return { worked: clock.worked, at: now, working }
  const gap = clock.at < watchedSince
  if (clock.working === working && !gap) return undefined
  const until = gap && !working ? Math.min(now, session.lastActivity) : now
  return { worked: workedUntil(clock, until), at: now, working }
}

/**
 * Stellt die Uhren der offenen Läufe nach einer Lesung. Ist der Status unbekannt oder hält Minimap den Lauf an (`run-halt.ts`
 * stellt sie dann), bleibt die Uhr; ohne Änderung dieselbe Liste.
 */
export function clockedRuns<T extends ClockRun>(runs: readonly T[], reading: ClockReading): readonly T[] {
  const find = sessionLookup(reading.sessions)
  const next = runs.map((run) => {
    // Liegt die Uhr des Laufs nach `now`, ist er nicht neu, sondern die Uhr des Rechners ging zurück.
    const unseen = run.start >= reading.seenSince && !(run.clock && run.clock.at > reading.now)
    if (run.end !== undefined || unseen || run.sessionId === undefined || run.halt) return run
    const session = find(run.sessionId)
    const clock = session?.status === undefined ? undefined : nextClock(run, session, reading)
    return clock ? { ...run, clock } : run
  })
  return next.some((run, index) => run !== runs[index]) ? next : runs
}
