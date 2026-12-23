/**
 * Kennungen und Zähler des Interaktionsvertrags v1 (Q9, Q22). Interaktions-IDs,
 * Ereignis-IDs und requestKey folgen einem Muster und tragen je eine Marke;
 * die Marke setzt nur das Schema (`v.brand`), nie ein `as`.
 *
 * `version` (unveränderliche Inhaltsfassung), `revision` (änderbarer Stand) und
 * `sequence` (Folge freigegebener Ereignisse) beginnen bei 1. Ein Cursor 0
 * heißt: noch kein Ereignis verarbeitet.
 */
import * as v from 'valibot'
import { parsedOr } from '../util/lenient'

/** Erstes Zeichen Buchstabe oder Ziffer, danach höchstens 63 aus Buchstaben, Ziffern, `_`, `.` und `-`. */
export const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/

/** Größter Zählerstand; so veröffentlicht ihn auch das Ausgabeschema der Werkzeuge. */
const MAX_COUNTER = 2_147_483_647

const stableId = v.pipe(v.string(), v.regex(ID_PATTERN))

export const interactionIdSchema = v.pipe(stableId, v.brand('InteractionId'))
export type InteractionId = v.InferOutput<typeof interactionIdSchema>

export const interactionEventIdSchema = v.pipe(stableId, v.brand('InteractionEventId'))
export type InteractionEventId = v.InferOutput<typeof interactionEventIdSchema>

/** Die fachliche Absicht eines Schreibaufrufs; Idempotenz gilt je Umgebung, Principal, Session und Werkzeug. */
export const requestKeySchema = v.pipe(stableId, v.brand('RequestKey'))
export type RequestKey = v.InferOutput<typeof requestKeySchema>

/** Eine ID ohne Marke für Teile innerhalb einer Interaktion (Optionen, Aufgaben, Befunde). */
export const localIdSchema = stableId

/** Ein Text mit mindestens einem sichtbaren Zeichen und höchstens `max` Zeichen. */
export const filledText = (max: number) => v.pipe(v.string(), v.nonEmpty(), v.maxLength(max), v.regex(/\S/))

/** version, revision und sequence: ganzzahlig ab 1. */
export const counterSchema = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(MAX_COUNTER))

/** afterSequence, ackThrough und cursor: ganzzahlig ab 0. */
export const cursorSchema = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(MAX_COUNTER))

/** Eine Interaktions-ID aus fremden Daten, geprüft; `undefined`, wenn sie keine ist. */
export const interactionIdFrom = (value: unknown): InteractionId | undefined => parsedOr(interactionIdSchema, value)

/** Eine Ereignis-ID aus fremden Daten, geprüft; `undefined`, wenn sie keine ist. */
export const eventIdFrom = (value: unknown): InteractionEventId | undefined => parsedOr(interactionEventIdSchema, value)

/** Ein requestKey aus fremden Daten, geprüft; `undefined`, wenn er keiner ist. */
export const requestKeyFrom = (value: unknown): RequestKey | undefined => parsedOr(requestKeySchema, value)
