// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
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
import * as v from 'valibot';
/** So viele Ereignisse gibt `events.since` höchstens auf einmal. */
export declare const JOURNAL_PAGE = 500;
/** Die Antwort von `events.since`. */
export declare const sinceOutput: v.UnionSchema<[v.ObjectSchema<{
    readonly events: v.SchemaWithPipe<readonly [v.ArraySchema<v.GenericSchema<unknown, import("./define").CoreEvent<string, unknown>>, undefined>, v.MaxLengthAction<import("./define").CoreEvent<string, unknown>[], 500, undefined>]>;
    readonly more: v.BooleanSchema<undefined>;
}, undefined>, v.ObjectSchema<{
    readonly reason: v.LiteralSchema<"expired", undefined>;
}, undefined>], undefined>;
