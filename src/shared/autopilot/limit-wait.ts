/**
 * Wie lange der Autopilot auf das Limit seines Kontos wartet (mehrere-konten/10, Q5, Q14). Rein; was über das Konto
 * bekannt ist, kommt als `AccountLimits`, gespeichert wird im Gedächtnis des Wächters (`AutopilotMemory`). Mit
 * Zeitpunkt endet das Warten von selbst, ohne Abfrage; ohne wartet er, bis der Nutzer „Fortsetzen“ wählt.
 */
import * as v from 'valibot'
import type { AccountLimits } from '../accounts/limit'
import type { AccountLimit } from '../provider-quota'
import { orUndefined } from '../util/lenient'

/** Das Warten: die Instanz des Kontos (`claude`, `claude:<uuid>`), wann das Limit gemeldet wurde und bis wann es gilt. */
export interface LimitWait extends AccountLimit {
  instance: string
  at: number
}

/** `continuedAt`: Wann der Nutzer ein Warten ohne Zeitpunkt beendete; nur ein jüngeres Limit hält danach wieder an. */
export interface LimitMemory {
  limit?: LimitWait | undefined
  continuedAt?: number | undefined
}

export const storedLimit = {
  limit: orUndefined(v.object({ instance: v.string(), at: v.number(), until: v.exactOptional(v.number()) })),
  continuedAt: orUndefined(v.number())
}

/** Was das Konto jetzt meldet, wenn es den Autopiloten anhält. */
function reported(instance: string, { reached }: AccountLimits, continuedAt: number, now: number) {
  if (!reached) return undefined
  const { until } = reached.limit
  if (until === undefined ? reached.at <= continuedAt : until <= now) return undefined
  return { instance, at: reached.at, ...reached.limit }
}

/** Ob ein gespeichertes Warten noch gilt: dasselbe Konto, dieselbe Anmeldung und nicht vorbei. */
function holds(
  wait: LimitWait,
  instance: string,
  { since = -Infinity, allowedAt = -Infinity }: AccountLimits,
  now: number
) {
  if (wait.instance !== instance || wait.at < since) return false
  return wait.until === undefined || (wait.until > now && wait.at >= allowedAt)
}

/** Das Warten jetzt: das gespeicherte oder das gemeldete, je nachdem, welches einen Zeitpunkt kennt oder jünger ist. */
export function limitWait(
  { limit: stored, continuedAt = -Infinity }: LimitMemory,
  instance: string,
  limits: AccountLimits,
  now: number
): LimitWait | undefined {
  const seen = reported(instance, limits, continuedAt, now)
  if (!stored || !holds(stored, instance, limits, now)) return seen
  if (!seen || (seen.until === undefined && stored.until === undefined)) return stored
  if (stored.until === undefined) return seen
  return seen.at >= stored.at ? seen : stored
}

/** „Fortsetzen“: Ein Warten ohne Zeitpunkt endet, eines mit Zeitpunkt läuft von selbst ab. */
export function continuedLimit({ limit, continuedAt }: LimitMemory, now: number): LimitMemory {
  if (limit && limit.until === undefined) return { continuedAt: now }
  return { ...(limit && { limit }), ...(continuedAt !== undefined && { continuedAt }) }
}
