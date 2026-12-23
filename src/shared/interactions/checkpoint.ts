/**
 * Gespeicherte Stände einer Interaktion (architektur.md, Speicher und
 * Konflikte; Q33): die Interaktion selbst, wieder gelesen wie fremde Daten,
 * und die Ansicht zum Wiederaufnehmen. Die Ansicht hält aktive und inaktive
 * Zweige, den Quizversuch und die Berichtsauswahl als getrennte Felder; ob ein
 * Zweig aktiv sein darf oder eine Punktzahl stimmt, prüft der Speicher nicht.
 *
 * Unbekannte Felder machen einen Stand ungültig: Nichts wird stillschweigend
 * übernommen, auch kein privater Zwischenstand eines Gastes.
 */
import * as v from 'valibot'
import { parsedOr } from '../util/lenient'
import { sessionIdSchema } from '../brands'
import { readAnswerSchema } from './answer-schema'
import { branchesSchema } from './branches'
import { jsonLength } from './canonical-json'
import { readEvent, type InteractionEvent } from './events'
import { guestCheckpointSchema } from './guest-checkpoint'
import { counterSchema, cursorSchema, interactionIdSchema, localIdSchema } from './ids'
import { INTERACTION_STATES, MAIN_ACTION_MAX, readContent, type Interaction } from './interaction'
import { LEVELS, PURPOSES, WAIT_MODES } from './purposes'
import { quizAttemptSchema, quizHistorySchema } from './quiz-attempt'

/** Größter JSON-Text einer Ansicht. */
const MAX_VIEW_LENGTH = 256_000
/** Höchstens so viele Einträge je Liste oder Zuordnung der Ansicht. */
const MAX_ITEMS = 200

const text = (max: number) => v.pipe(v.string(), v.nonEmpty(), v.maxLength(max))
const ids = v.pipe(v.array(localIdSchema), v.maxLength(MAX_ITEMS))
const entries = <T extends v.GenericSchema>(item: T) =>
  v.pipe(
    v.record(localIdSchema, item),
    v.check((value) => Object.keys(value).length <= MAX_ITEMS)
  )

/**
 * Was eine Fragerunde (Ticket 15) neben Schritt und Zweigen merkt: die Fassung des Entwurfs, die übersprungenen
 * Fragen und ob die Übersicht offen ist.
 */
const roundSchema = v.strictObject({
  version: counterSchema,
  skipped: ids,
  overview: v.optional(v.literal(true))
})

/** Die Auswahl eines Berichts zu einer Revision mit Anmerkungen je Befund. */
const reportSchema = v.strictObject({
  revision: counterSchema,
  selected: ids,
  annotations: entries(text(2_000))
})

const checkpointViewSchema = v.pipe(
  v.strictObject({
    step: v.optional(localIdSchema),
    branches: branchesSchema,
    /** Der laufende Quizversuch (`quiz-attempt.ts`): Bindung an Fassung und Schlüssel, Folge, Hinweise, Antworten. */
    attempt: v.optional(quizAttemptSchema),
    /** Die abgegebenen Quizversuche mit ihrer Bewertung und die offene Auswertung (Ticket 28). */
    quiz: v.optional(quizHistorySchema),
    report: v.optional(reportSchema),
    /** Der Checkpoint des Gastes einer Custom-Seite (Ticket 09): Schritt, Formularwerte, Fokusanker je Fassung. */
    guest: v.optional(guestCheckpointSchema),
    /** Der Stand einer Fragerunde (Ticket 15); Schritt und Zweige stehen in `step` und `branches`. */
    round: v.optional(roundSchema)
  }),
  v.check((view) => jsonLength(view) <= MAX_VIEW_LENGTH)
)

/** Wo der Nutzer stand: Schritt, Zweige, Versuch und Berichtsauswahl, getrennt gehalten. */
export type CheckpointView = v.InferOutput<typeof checkpointViewSchema>

/** Die Ansicht ohne Schritt, Zweige, Versuch und Auswahl. */
export const EMPTY_VIEW: CheckpointView = { branches: { active: {}, inactive: {} } }

/** Eine Ansicht aus gespeicherten oder übergebenen Daten; `undefined`, wenn sie nicht passt. */
export const readCheckpointView = (raw: unknown): CheckpointView | undefined => parsedOr(checkpointViewSchema, raw)

const ownerSchema = v.strictObject({
  environmentId: text(4_096),
  workdir: v.exactOptional(text(4_096)),
  principal: text(200),
  sessionId: sessionIdSchema
})

const frameSchema = v.strictObject({
  id: interactionIdSchema,
  owner: ownerSchema,
  purpose: v.picklist(PURPOSES),
  mode: v.picklist(WAIT_MODES),
  level: v.picklist(LEVELS),
  title: v.optional(v.pipe(text(200), v.regex(/\S/))),
  mainAction: v.optional(v.pipe(text(MAIN_ACTION_MAX), v.regex(/\S/))),
  version: counterSchema,
  revision: counterSchema,
  state: v.picklist(INTERACTION_STATES),
  content: v.unknown(),
  schema: v.optional(v.unknown()),
  expiresAt: v.optional(v.pipe(v.number(), v.safeInteger())),
  events: v.array(v.unknown()),
  acknowledged: cursorSchema,
  handedOverAt: v.exactOptional(cursorSchema),
  restoredFrom: v.exactOptional(counterSchema),
  requestKeys: v.optional(
    v.pipe(v.array(v.strictObject({ slot: text(16_384), fingerprint: text(64) })), v.maxLength(64))
  )
})

/** Die Ereignisse in Folge: Sequenz `n + 1` an Stelle `n`, dieselbe Interaktion, keine spätere Fassung. */
function readEvents(raw: readonly unknown[], id: string, version: number): InteractionEvent[] | undefined {
  const events: InteractionEvent[] = []
  for (const [index, item] of raw.entries()) {
    const event = readEvent(item)
    if ('reason' in event) return undefined
    if (event.sequence !== index + 1 || event.interactionId !== id || event.version > version) return undefined
    events.push(event)
  }
  return events
}

/** Eine gespeicherte Interaktion, geprüft wie bei der Anlage; `undefined`, wenn ein Teil nicht passt. */
export function readStoredInteraction(raw: unknown): Interaction | undefined {
  const frame = v.safeParse(frameSchema, raw)
  if (!frame.success) return undefined
  const {
    title,
    mainAction,
    schema: rawSchema,
    expiresAt,
    requestKeys,
    content: rawContent,
    events: rawEvents,
    ...rest
  } = frame.output
  const read = readContent(rawContent)
  if (!('content' in read)) return undefined
  const schema = rawSchema === undefined ? undefined : readAnswerSchema(rawSchema)
  if (schema && 'reason' in schema) return undefined
  const events = readEvents(rawEvents, rest.id, rest.version)
  if (!events || rest.acknowledged > events.length || (rest.handedOverAt ?? 0) > events.length) return undefined
  return {
    ...rest,
    ...(title !== undefined && { title }),
    ...(mainAction !== undefined && { mainAction }),
    content: read.content,
    ...(schema && { schema }),
    ...(expiresAt !== undefined && { expiresAt }),
    ...(requestKeys && { requestKeys }),
    events
  }
}
