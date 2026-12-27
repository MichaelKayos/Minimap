/**
 * Das Zählprotokoll der Läufe (laufgrenzen/04): je Kalenderwoche, wie viele
 * Läufe mit welchem Wort endeten und wie viele davon über der Schwelle lagen,
 * gemessen an der Arbeitszeit wie die Zeitgrenze (`run-clock.ts`).
 * Nur Summen, ohne Tickets und Sessions; so ist das Erfolgsmaß aus
 * laufgrenzen/03 über die `MAX_RUNS` des Verlaufs hinaus messbar. Gezählt wird
 * am Übergang zwischen zwei Fassungen des Verlaufs, geführt von
 * `src/main/adapters/app-data/run-counts.ts`. Reine Funktionen.
 */
import * as v from 'valibot'
import { asObject } from '../util/as-object'
import { orUndefined, parsedOr } from '../util/lenient'
import { clockOf, workedUntil } from './run-clock'
import { sameRun } from './run-limit'
import { RUN_OUTCOMES, type AutopilotRun, type RunOutcome } from './runs'

/** Die Dauerschwelle aus laufgrenzen/03: Darüber gilt ein Lauf als lang. */
const LONG_RUN = 60 * 60_000

const WEEK = 7 * 24 * 60 * 60_000

/** So viele Wochen behält das Protokoll je Ordner, die neuesten. */
const MAX_WEEKS = 52

const sums = v.fallback(
  v.object(v.entriesFromList(RUN_OUTCOMES, orUndefined(v.pipe(v.number(), v.integer(), v.minValue(1))))),
  {}
)

/** `runs`: beendete Läufe je Wort; `long`: die davon über der Schwelle, auch je Wort, denn das Maß trennt *in Prüfung* ab. */
const weekCounts = v.object({ runs: sums, long: sums })

type Sums = v.InferOutput<typeof sums>

/** Je ISO-Woche (`2026-W52`) die Summen; eine Woche ohne Läufe fehlt. */
type RunCounts = Readonly<Record<string, v.InferOutput<typeof weekCounts>>>

/** Liest die Summen eines Ordners; was ungültig ist, fällt einzeln weg. */
export function readRunCounts(stored: unknown): RunCounts {
  return Object.fromEntries(
    Object.entries(asObject(stored)).flatMap(([week, value]) => {
      const counts = /^\d{4}-W\d{2}$/.test(week) ? parsedOr(weekCounts, value) : undefined
      return counts ? [[week, counts]] : []
    })
  )
}

/**
 * Die ISO-Woche des Starts, in UTC. Der Start, weil er sich nie ändert: Eine
 * späte Prüfung setzt das Ende neu und träfe sonst eine andere Woche. UTC, damit
 * ein Wechsel der Zeitzone denselben Lauf nicht verschiebt. Das Jahr einer Woche
 * ist das ihres Donnerstags.
 */
function weekOf({ start }: Pick<AutopilotRun, 'start'>): string {
  const thursday = new Date(start)
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7))
  const year = thursday.getUTCFullYear()
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / WEEK) + 1
  return `${year}-W${String(week).padStart(2, '0')}`
}

/** Das gezählte Wort: Ein Grenzstopp bleibt einer, auch wenn das Ticket danach in die Prüfung kam. */
const wordOf = ({ limit, result }: AutopilotRun): RunOutcome => (limit ? 'limit-stopped' : result)

/** Nach der Arbeitszeit am Lauf, ohne Warten; ein Lauf ohne sie (alter Verlauf, Fehlstart) nach der Zeit von Start bis Ende. */
const isLong = (run: AutopilotRun): boolean => workedUntil(clockOf(run), run.end ?? run.start) > LONG_RUN

function add(counts: Sums, word: RunOutcome, by: 1 | -1): Sums {
  const { [word]: before = 0, ...others } = counts
  const next = before + by
  return next > 0 ? { ...others, [word]: next } : others
}

/** Zählt den Lauf unter `word` dazu (`1`) oder nimmt ihn dort weg (`-1`). */
function counted(counts: RunCounts, run: AutopilotRun, word: RunOutcome, by: 1 | -1): RunCounts {
  const week = weekOf(run)
  const { runs, long } = counts[week] ?? { runs: {}, long: {} }
  return { ...counts, [week]: { runs: add(runs, word, by), long: isLong(run) ? add(long, word, by) : long } }
}

/**
 * Ein gezählter Lauf, dessen Wort sich änderte (`lateReview`): Er wechselt das
 * Wort. Seine Dauer bleibt die bis zum ersten Ende, denn danach wartete er auf
 * den Nutzer. Steht er nicht mehr im Protokoll, gibt es nichts zu berichtigen.
 */
function moved(counts: RunCounts, old: AutopilotRun, word: RunOutcome): RunCounts {
  const from = wordOf(old)
  if (from === word || !counts[weekOf(old)]?.runs[from]) return counts
  return counted(counted(counts, old, from, -1), old, word, 1)
}

/**
 * Die Summen nach einer Änderung des Verlaufs von `before` zu `after`: Ein Lauf
 * zählt, wenn er endet; was schon beendet war, zählt nicht wieder, und was aus
 * dem Verlauf fällt, bleibt gezählt. Ohne Änderung dieselben Summen.
 */
export function countedChanges(
  counts: RunCounts,
  before: readonly AutopilotRun[],
  after: readonly AutopilotRun[]
): RunCounts {
  let next = counts
  for (const run of after) {
    if (run.end === undefined) continue
    const old = before.find((one) => sameRun(one, run))
    next = old?.end === undefined ? counted(next, run, wordOf(run), 1) : moved(next, old, wordOf(run))
  }
  if (next === counts) return counts
  const weeks = Object.entries(next).sort(([one], [other]) => (one < other ? -1 : 1))
  return Object.fromEntries(weeks.slice(-MAX_WEEKS))
}
