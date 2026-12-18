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
import * as v from 'valibot'
import { eventIdSchema } from '../../brands'
import { CLI_NAME } from '../../plugins/define'
import { coreEventSchema, type CoreEvent } from './index'
import { eventTime } from './define'

/** Ein Name `ext.<id>.<was-geschah>`: `<id>` ist die Kennung der Erweiterung, beide Teile wie ihre Befehle (CLI). */
const EXT_EVENT_NAME = new RegExp(`^ext\\.${CLI_NAME.source.slice(1, -1)}\\.${CLI_NAME.source.slice(1, -1)}$`)

/** So lang darf ein Name höchstens sein: Kennung (64) und Ereignis (64) mit `ext.` und Punkt. */
const EXT_NAME_CHARS = 140

/** Ein Feld der Nutzlast heißt wie die des Kerns: klein beginnend, Buchstaben und Ziffern (`sessionId`). */
export const PAYLOAD_KEY = /^[a-z][A-Za-z0-9]{0,39}$/

/** So viele Felder hat eine Nutzlast höchstens. */
export const PAYLOAD_FIELDS = 20

/** Ein Steuerzeichen (C0 und C1, auch Zeilenumbrüche). */
const isControl = (code: number): boolean => code < 0x20 || (code >= 0x7f && code <= 0x9f)

/** Eine Kennung in der Nutzlast: ein Pfad, eine ID, ein Wort; eine Zeile, ohne Steuerzeichen. */
export const payloadWord = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(4_096),
  v.check((text) => ![...text].some((char) => isControl(char.charCodeAt(0))))
)

/** Der Name eines eigenen Ereignisses. */
export type ExtEventName = `ext.${string}.${string}`

/** Die Nutzlast eines eigenen Ereignisses: Feld → Wort. */
export type ExtPayload = Readonly<Record<string, string>>

/** Ein eigenes Ereignis mit Hülle, wie jede Verbindung es bekommt. */
export type ExtEvent = CoreEvent<ExtEventName, ExtPayload>

/** Ob `name` ein eigenes Ereignis einer Erweiterung ist. */
export function isExtEventName(name: string): name is ExtEventName {
  return name.length <= EXT_NAME_CHARS && EXT_EVENT_NAME.test(name)
}

/** Kennung der Erweiterung und Ereignis aus einem Namen `ext.<id>.<was-geschah>`; für andere `undefined`. */
export function ownerOf(name: string): { readonly id: string; readonly event: string } | undefined {
  if (!isExtEventName(name)) return undefined
  const [, id = '', event = ''] = name.split('.')
  return { id, event }
}

export const extEventNameSchema = v.pipe(v.string(), v.check(isExtEventName)) as unknown as v.GenericSchema<
  unknown,
  ExtEventName
>

/** Die Hülle eines eigenen Ereignisses, gleich welche Erweiterung es erklärt. */
export const extEventSchema = v.object({
  name: extEventNameSchema,
  id: eventIdSchema,
  at: eventTime,
  payload: v.pipe(v.record(v.pipe(v.string(), v.regex(PAYLOAD_KEY)), payloadWord), v.maxEntries(PAYLOAD_FIELDS))
}) as unknown as v.GenericSchema<unknown, ExtEvent>

/**
 * Irgendein Ereignis, wie es im Journal und in `events.since` steht: eines des Kerns nach seinem Katalog, oder ein
 * eigenes einer Erweiterung in seiner Hülle.
 */
export const anyEventSchema = v.union([coreEventSchema, extEventSchema]) as v.GenericSchema<unknown, CoreEvent>
