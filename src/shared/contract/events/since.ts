/**
 * Nachlesen aus dem Journal der Ereignisse (erweiterungen/15, ADR 0027): Wer
 * Ereignisse verpasst hat, fragt `events.since(cursor)`. Der Cursor ist die
 * `id` des letzten Ereignisses, das der Client gesehen hat
 * (`<startkennung>:<nummer>`, `eventIdSchema`). Die Antwort sind die
 * Ereignisse danach, in der Reihenfolge, höchstens `JOURNAL_PAGE` auf einmal;
 * `more` sagt, dass ab dem letzten weitergelesen werden kann. Ist der Cursor
 * abgelaufen oder unbekannt, lautet sie `{ reason: 'expired' }`: Der Client
 * liest dann den Stand neu, wie nach einem Wiederverbinden (ADR 0024).
 * Eigene Ereignisse der Erweiterungen (erweiterungen/16) stehen darin, solange
 * ihre Erweiterung sie erklärt.
 */
import * as v from 'valibot'
import { anyEventSchema } from './extension'

/** So viele Ereignisse gibt `events.since` höchstens auf einmal. */
export const JOURNAL_PAGE = 500

/** Die Antwort von `events.since`. */
export const sinceOutput = v.union([
  v.object({ events: v.pipe(v.array(anyEventSchema), v.maxLength(JOURNAL_PAGE)), more: v.boolean() }),
  v.object({ reason: v.literal('expired') })
])
