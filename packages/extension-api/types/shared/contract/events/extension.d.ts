// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Eigene Ereignisse der Erweiterungen (erweiterungen/16, Q32, ADR 0027): Eine Erweiterung erklärt in ihrem Manifest
 * Ereignisse `ext.<id>.<was-geschah>` mit dem Schema ihrer Nutzlast (`events` in `extension-api/manifest.ts`) und
 * sendet sie über den Kern. Der Kern prüft Absender und Schema, vergibt `id` und `at` wie bei seinen eigenen,
 * schreibt sie ins Journal und gibt sie an die Abos. Sie sind nur zum Lesen, wie alle Ereignisse.
 *
 * Über jede Verbindung gehen sie auf einem Kanal, `events.extension` (`./subscribe.ts`): Ihre Namen stehen erst zur
 * Laufzeit fest. Diese Hülle ist die Form, die jedes eigene Ereignis hat, gleich welche Erweiterung es erklärt: eine
 * Nutzlast aus Wörtern (Kennungen und Wörter einer Auswahl, Q31). Was eine Erweiterung genau erklärt, prüft der Kern
 * beim Senden mit ihrem Manifest.
 */
import * as v from 'valibot';
import { type CoreEvent } from './index';
/** Ein Feld der Nutzlast heißt wie die des Kerns: klein beginnend, Buchstaben und Ziffern (`sessionId`). */
export declare const PAYLOAD_KEY: RegExp;
/** So viele Felder hat eine Nutzlast höchstens. */
export declare const PAYLOAD_FIELDS = 20;
/** Eine Kennung in der Nutzlast: ein Pfad, eine ID, ein Wort; eine Zeile, ohne Steuerzeichen. */
export declare const payloadWord: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.NonEmptyAction<string, undefined>, v.MaxLengthAction<string, 4096, undefined>, v.CheckAction<string, undefined>]>;
/** Der Name eines eigenen Ereignisses. */
export type ExtEventName = `ext.${string}.${string}`;
/** Die Nutzlast eines eigenen Ereignisses: Feld → Wort. */
export type ExtPayload = Readonly<Record<string, string>>;
/** Ein eigenes Ereignis mit Hülle, wie jede Verbindung es bekommt. */
export type ExtEvent = CoreEvent<ExtEventName, ExtPayload>;
/** Ob `name` ein eigenes Ereignis einer Erweiterung ist. */
export declare function isExtEventName(name: string): name is ExtEventName;
/** Kennung der Erweiterung und Ereignis aus einem Namen `ext.<id>.<was-geschah>`; für andere `undefined`. */
export declare function ownerOf(name: string): {
    readonly id: string;
    readonly event: string;
} | undefined;
export declare const extEventNameSchema: v.GenericSchema<unknown, ExtEventName>;
/** Die Hülle eines eigenen Ereignisses, gleich welche Erweiterung es erklärt. */
export declare const extEventSchema: v.GenericSchema<unknown, ExtEvent>;
/**
 * Irgendein Ereignis, wie es im Journal und in `events.since` steht: eines des Kerns nach seinem Katalog, oder ein
 * eigenes einer Erweiterung in seiner Hülle.
 */
export declare const anyEventSchema: v.GenericSchema<unknown, CoreEvent>;
