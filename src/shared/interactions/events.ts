/**
 * Der Ereignisumschlag v1 (vertrag.md, Beispiel für das nächste Ereignis):
 * `contract`, `interactionId`, `version` (die gezeigte Inhaltsfassung),
 * `sequence`, `eventId`, `kind` und `payload`; nur `correction` trägt
 * `supersedes`. Die Arten sind geschlossen. Nur `answer` und die Antwortform
 * von `correction` unterliegen dem Nutzschema; eigener Text (`custom_answer`)
 * bleibt außerhalb und erfüllt keine erforderliche Auswahl.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import { jsonLength } from './canonical-json'
import { counterSchema, interactionEventIdSchema, interactionIdSchema, localIdSchema } from './ids'
import { closeReasonSchema, invalidInput, refuse, type Refusal } from './reasons'

export const CONTRACT_VERSION = 1

export const EVENT_KINDS = [
  'quiz_result',
  'answer',
  'custom_answer',
  'request',
  'feedback',
  'correction',
  'declined',
  'expired',
  'closed'
] as const

export type EventKind = (typeof EVENT_KINDS)[number]

/** Größter JSON-Text eines Ereignisses; ein Kurztyp mit großer Antwort (access, Ticket 57) prüft sein Budget daran. */
export const MAX_EVENT_LENGTH = 64_000

/** Eigener Text: 1 bis 2.000 Zeichen mit mindestens einem sichtbaren. */
const customTextSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(2_000), v.regex(/\S/))

/** Strukturierte Antwort: ein Objekt; das Nutzschema der Interaktion prüft den Inhalt. */
const answerPayloadSchema = v.record(v.string(), v.unknown())

const envelope = {
  contract: v.literal(CONTRACT_VERSION),
  interactionId: interactionIdSchema,
  version: counterSchema,
  sequence: counterSchema,
  eventId: interactionEventIdSchema
}

const quizBase = { quizId: localIdSchema, quizVersion: counterSchema, attemptId: localIdSchema }
const points = v.pipe(v.number(), v.finite(), v.minValue(0))

/**
 * Ein freigegebener Quizversuch: `aggregate` nur Punkte, ohne Lösungen,
 * Einzelantworten, Hinweise oder Zeitverläufe; `selected` nur bestätigte Aufgaben.
 */
const quizResultSchema = v.variant('scope', [
  v.pipe(
    v.strictObject({
      ...quizBase,
      scope: v.literal('aggregate'),
      score: points,
      possible: points,
      /** Bei offener manueller Bewertung ist der Punktestand vorläufig (agent-driven-interactions/29). */
      provisional: v.optional(v.literal(true))
    }),
    v.check((result) => result.score <= result.possible)
  ),
  v.strictObject({
    ...quizBase,
    scope: v.literal('selected'),
    answers: v.pipe(
      v.array(v.strictObject({ itemId: localIdSchema, answer: v.unknown() })),
      v.minLength(1),
      v.maxLength(200)
    )
  })
])

const empty = v.strictObject({})

const eventSchema = v.variant('kind', [
  v.strictObject({ ...envelope, kind: v.literal('quiz_result'), payload: quizResultSchema }),
  v.strictObject({ ...envelope, kind: v.literal('answer'), payload: answerPayloadSchema }),
  v.strictObject({
    ...envelope,
    kind: v.literal('custom_answer'),
    payload: v.strictObject({ text: customTextSchema })
  }),
  v.strictObject({
    ...envelope,
    kind: v.literal('request'),
    payload: v.strictObject({ action: localIdSchema, data: v.optional(answerPayloadSchema) })
  }),
  v.strictObject({
    ...envelope,
    kind: v.literal('feedback'),
    payload: v.strictObject({ anchor: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)), comment: customTextSchema })
  }),
  v.strictObject({
    ...envelope,
    kind: v.literal('correction'),
    supersedes: interactionEventIdSchema,
    payload: v.union([v.strictObject({ answer: answerPayloadSchema }), v.strictObject({ text: customTextSchema })])
  }),
  v.strictObject({ ...envelope, kind: v.literal('declined'), payload: empty }),
  v.strictObject({ ...envelope, kind: v.literal('expired'), payload: empty }),
  v.strictObject({ ...envelope, kind: v.literal('closed'), payload: v.strictObject({ reason: closeReasonSchema }) })
])

export type InteractionEvent = v.InferOutput<typeof eventSchema>
export type EventOf<K extends EventKind> = Extract<InteractionEvent, { kind: K }>

/** Die Felder, die jedes Ereignis trägt, unabhängig von seiner Art. */
export type Envelope = Pick<InteractionEvent, 'contract' | 'interactionId' | 'version' | 'sequence' | 'eventId'>

const isEventKind = (value: unknown): value is EventKind => EVENT_KINDS.some((kind) => kind === value)

type EventRead = InteractionEvent | Refusal<'invalid_input' | 'unsupported' | 'limit_exceeded'>

/**
 * Ein Ereignis aus fremden Daten. Ein anderer Vertragsstand oder eine unbekannte
 * Art ist `unsupported`, eine falsche Form `invalid_input` mit Feldpfad, ein zu
 * großes Ereignis `limit_exceeded`.
 */
export function readEvent(raw: unknown): EventRead {
  if (!isRecord(raw)) return refuse('invalid_input', '')
  const { contract, kind } = raw
  if (typeof contract === 'number' && contract !== CONTRACT_VERSION) return refuse('unsupported', '/contract')
  if (typeof kind === 'string' && !isEventKind(kind)) return refuse('unsupported', '/kind')
  if (jsonLength(raw) > MAX_EVENT_LENGTH) return refuse('limit_exceeded', '')
  const read = v.safeParse(eventSchema, raw)
  return read.success ? read.output : invalidInput(read.issues)
}
