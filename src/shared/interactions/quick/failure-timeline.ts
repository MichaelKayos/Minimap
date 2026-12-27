/**
 * Die Zeitachse eines Ausfalls (agent-driven-interactions/56, komponenten.md „failure“): rein gerechnet aus
 * synthetischen Werten, ohne Uhr, ohne Warten, ohne Verbindung. Versuch k (ab 0) startet bei k · (Versuchsdauer +
 * Pause), also nach der bisherigen Dauer plus Pause, und endet eine Versuchsdauer später. Ob er gelingt, entscheidet
 * sein Start: ab der Erholungszeit antwortet der Dienst. Nach dem ersten Erfolg folgt kein Versuch mehr.
 *
 * Ein ungültiger Wartewert ergibt keine Zeitachse, sondern `invalid_wait` mit dem Feld aus einer geschlossenen Menge;
 * nichts wirft, nichts läuft endlos. Null Versuche ergeben eine leere Folge ohne Ergebnis.
 */
import { FAILURE_LIMITS, type FailureStrategy } from './compose-failure'

/** Ein gerechneter Versuch, nummeriert ab 1, mit Start und Ende in ms ab dem ersten Versuch. */
export interface FailureAttempt {
  number: number
  startMs: number
  endMs: number
  ok: boolean
}

/** Wie der Ablauf endet: Dienst erholt, aufgegeben oder auf die lokale Kopie ausgewichen, mit dem Zeitpunkt. */
export interface FailureOutcome {
  kind: 'recovered' | 'aborted' | 'cached'
  atMs: number
}

/** Die Felder, deren Wert eine Zeitachse verhindern kann. */
type FailureWaitField = 'attemptMs' | 'recoveryMs' | 'tries' | 'pauseMs' | 'retries'

interface InvalidWait {
  reason: 'invalid_wait'
  field: FailureWaitField
}

/** Was der Dienst vorgibt: Dauer eines Versuchs und Beginn der Erholung. */
interface FailureService {
  attemptMs: number
  recoveryMs: number
}

/** Die gewählte Strategie; nur `retry` trägt Wiederholungen und Pause. */
export type FailurePlan =
  | { strategy: 'retry'; retries: number; pauseMs: number }
  | { strategy: Exclude<FailureStrategy, 'retry'> }

/** So viele Versuche rechnet die Zeitachse höchstens: der erste und alle Wiederholungen. */
const MAX_TRIES = 1 + FAILURE_LIMITS.retries.max

const within = (value: number, range: { min: number; max: number }): boolean =>
  Number.isSafeInteger(value) && value >= range.min && value <= range.max

const pauseFits = (value: number): boolean =>
  within(value, FAILURE_LIMITS.pauseMs) && value % FAILURE_LIMITS.pauseMs.step === 0

function invalidField(input: FailureService & { tries: number; pauseMs: number }): FailureWaitField | undefined {
  if (!within(input.attemptMs, FAILURE_LIMITS.attemptMs)) return 'attemptMs'
  if (!within(input.recoveryMs, FAILURE_LIMITS.recoveryMs)) return 'recoveryMs'
  if (!within(input.tries, { min: 0, max: MAX_TRIES })) return 'tries'
  return pauseFits(input.pauseMs) ? undefined : 'pauseMs'
}

/** Die Versuche bis zum ersten Erfolg, höchstens `tries`; bei einem ungültigen Wert `invalid_wait`. */
export function failureAttempts(
  input: FailureService & { tries: number; pauseMs: number }
): { attempts: FailureAttempt[] } | InvalidWait {
  const field = invalidField(input)
  if (field) return { reason: 'invalid_wait', field }
  const attempts: FailureAttempt[] = []
  for (let index = 0; index < input.tries; index++) {
    const startMs = index * (input.attemptMs + input.pauseMs)
    const ok = startMs >= input.recoveryMs
    attempts.push({ number: index + 1, startMs, endMs: startMs + input.attemptMs, ok })
    if (ok) break
  }
  return { attempts }
}

/** Das Ende des Ablaufs nach dem letzten Versuch; ohne Versuch `undefined`. */
export function failureOutcomeOf(
  strategy: FailureStrategy,
  attempts: readonly FailureAttempt[]
): FailureOutcome | undefined {
  const last = attempts.at(-1)
  if (!last) return undefined
  if (last.ok) return { kind: 'recovered', atMs: last.endMs }
  return { kind: strategy === 'cache' ? 'cached' : 'aborted', atMs: last.endMs }
}

/** Die Zeitachse zu einer Strategie: Versuche und Ende; bei einem ungültigen Wert `invalid_wait`. */
export function failureTimelineOf(
  service: FailureService,
  plan: FailurePlan
): { attempts: FailureAttempt[]; outcome?: FailureOutcome } | InvalidWait {
  if (plan.strategy === 'retry' && !within(plan.retries, FAILURE_LIMITS.retries))
    return { reason: 'invalid_wait', field: 'retries' }
  const read = failureAttempts(
    plan.strategy === 'retry'
      ? { ...service, tries: 1 + plan.retries, pauseMs: plan.pauseMs }
      : { ...service, tries: 1, pauseMs: 0 }
  )
  if ('reason' in read) return read
  const outcome = failureOutcomeOf(plan.strategy, read.attempts)
  return outcome ? { attempts: read.attempts, outcome } : { attempts: read.attempts }
}
