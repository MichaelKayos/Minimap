/**
 * Eine Interaktion als Wert und ihre Übergänge ohne Nutzerantwort: anlegen,
 * neue Inhaltsfassung, schließen und ablaufen (vertrag.md, architektur.md).
 * Reine Funktionen: Zeit kommt als `now` (ms seit der Epoche), IDs kommen von
 * außen; nichts liest eine Uhr, nichts würfelt, nichts wirft.
 *
 * Zustände: `pending` (offen, eine Antwort wird erwartet), `published`
 * (informativ offen), `answered`, `declined`, `expired`, `closed`. Die letzten
 * drei sind endgültig. Jede Änderung erhöht `revision`; eine neue
 * Inhaltsfassung erhöht `version` und verlangt eine erneute Bestätigung.
 */
import * as v from 'valibot'
import type { SessionId } from '../brands'
import { jsonLength } from './canonical-json'
import { readAnswerSchema, type AnswerSchema } from './answer-schema'
import { CONTRACT_VERSION, type Envelope, type EventOf, type InteractionEvent } from './events'
import {
  counterSchema,
  filledText,
  interactionIdSchema,
  localIdSchema,
  requestKeySchema,
  type InteractionEventId,
  type InteractionId,
  type RequestKey
} from './ids'
import { resolveFraming, type Level, type Purpose, type WaitMode } from './purposes'
import { breach, closeReasonSchema, inputBreach, refuse, type Refusal } from './reasons'
import { quickTitleOf, readQuickContent } from './quick/read'
import type { StoredRequestKey } from './request-keys'
import { applySections, sectionsSchema, type SectionReplacement } from './sections'

export const INTERACTION_STATES = ['pending', 'published', 'answered', 'declined', 'expired', 'closed'] as const
export type InteractionState = (typeof INTERACTION_STATES)[number]

const FINAL_STATES: readonly InteractionState[] = ['declined', 'expired', 'closed']

/** Transportfrist von wait: höchstens 30 s, Vorgabe 0. Gehört nicht zur fachlichen Identität. */
export const MAX_WAIT_MS = 30_000
export const waitMsSchema = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(MAX_WAIT_MS))

/** Größter JSON-Text eines Inhalts. */
const MAX_CONTENT_LENGTH = 256_000

/** Wer eine Interaktion angelegt hat; nur diese Verbindung darf sie lesen und ändern. */
export interface Owner {
  /** Der Pfad der Umgebung, wie die App sie kennt; auch für Läufe in ihren Worktrees. */
  environmentId: string
  /** Der Arbeitsordner des Laufs, der die Frage anlegte; Pakete liegen relativ zu ihm. Fehlt er, gilt die Umgebung. */
  workdir?: string
  principal: string
  sessionId: SessionId
}

/** Der Inhalt einer Fassung; `choice` ist die frühere v1-Auswahlfrage und wird genau geprüft. */
export type Content = { type: string } & Record<string, unknown>

export interface Interaction {
  id: InteractionId
  owner: Owner
  purpose: Purpose
  mode: WaitMode
  level: Level
  title?: string
  /** Die Beschriftung der Hauptaktion, die der Agent vorschlägt (Q54); bleibt über neue Fassungen wie der Titel. */
  mainAction?: string
  version: number
  revision: number
  state: InteractionState
  content: Content
  schema?: AnswerSchema
  /** Optionales Ablaufdatum in ms; ohne es bleibt die Frage unbegrenzt offen (Q37). */
  expiresAt?: number
  /** Freigegebene Ereignisse; `events[n]` hat die Sequenz `n + 1`. Nur anhängen, nie ändern. */
  events: readonly InteractionEvent[]
  /** Bis zu dieser Sequenz hat der Empfänger lückenlos bestätigt; 0: nichts. */
  acknowledged: number
  /**
   * Nach einer Neuzuordnung (`handover.ts`): Der jetzige Besitzer liest erst
   * Ereignisse nach dieser Sequenz; frühere gehörten dem bisherigen. Fehlt: 0.
   */
  handedOverAt?: number
  /** Die gemerkten requestKeys dieser Interaktion; mit ihr gespeichert, damit sie einen Neustart überdauern. */
  requestKeys?: readonly StoredRequestKey[]
  /** Die gezeigte Fassung stellt diese frühere wieder her (Ticket 17, Q34); fehlt bei einer Fassung des Agenten. */
  restoredFrom?: number
}

const contentSchema = v.looseObject({ type: localIdSchema })

/**
 * Der Inhalt einer Fassung, eingepackt: Ein Inhalt darf selbst ein Feld `reason` haben.
 * Ein registrierter Kurztyp (`quick/index.ts`, etwa die frühere v1-Auswahlfrage `choice`)
 * wird in Form und Fachregeln geprüft; jeder andere Typ nur im Rahmen.
 */
export function readContent(raw: unknown): { content: Content } | Refusal<'invalid_input' | 'limit_exceeded'> {
  if (jsonLength(raw) > MAX_CONTENT_LENGTH) return refuse('limit_exceeded', '/content')
  const frame = v.safeParse(contentSchema, raw)
  if (!frame.success) return inputBreach(frame.issues, '/content')
  return readQuickContent(frame.output)
}

/** Die Beschriftung der Hauptaktion höchstens, in Zeichen (Q54). */
export const MAIN_ACTION_MAX = 40
const mainActionSchema = filledText(MAIN_ACTION_MAX)

export const createFrameSchema = v.strictObject({
  requestKey: requestKeySchema,
  content: v.unknown(),
  title: v.optional(filledText(200)),
  mainAction: v.optional(mainActionSchema),
  purpose: v.optional(v.unknown()),
  mode: v.optional(v.unknown()),
  level: v.optional(v.unknown()),
  schema: v.optional(v.unknown()),
  expiresAt: v.optional(v.pipe(v.string(), v.isoTimestamp())),
  waitMs: v.optional(waitMsSchema)
})

/** Eine geprüfte Eingabe für create_interaction mit allen Vorgaben. */
interface CreateRequest {
  requestKey: RequestKey
  purpose: Purpose
  mode: WaitMode
  level: Level
  title?: string
  mainAction?: string
  content: Content
  schema?: AnswerSchema
  expiresAt?: number
  waitMs: number
}

type CreateRead = CreateRequest | Refusal<'invalid_input' | 'unsupported' | 'limit_exceeded'>

/** Das optionale Nutzschema; fehlt es, gilt keines. */
const optionalSchema = (raw: unknown) => (raw === undefined ? undefined : readAnswerSchema(raw))

/**
 * Liest die Argumente von create_interaction, ohne Uhr: Eine Wiederholung
 * desselben Auftrags bleibt auch nach dem Ablaufdatum dieselbe Eingabe. Ob das
 * Ablaufdatum für eine neue Anlage noch in der Zukunft liegt, prüft
 * `staleExpiry`. Eine abgewiesene Eingabe reserviert nichts.
 */
export function readCreateRequest(raw: unknown): CreateRead {
  const frame = v.safeParse(createFrameSchema, raw)
  if (!frame.success) return inputBreach(frame.issues)
  const input = frame.output
  const read = readContent(input.content)
  if (!('content' in read)) return read
  const { content } = read
  const framing = resolveFraming(input, content.type)
  if ('reason' in framing) return framing
  const schema = optionalSchema(input.schema)
  if (schema && 'reason' in schema) return schema
  const expiresAt = input.expiresAt === undefined ? undefined : Date.parse(input.expiresAt)
  // Kurzformat: Den fehlenden Titel ergänzt der Inhalt (title, question, subject), nie ein lokalisierter Name.
  const title = input.title ?? quickTitleOf(content)
  return {
    requestKey: input.requestKey,
    ...framing,
    ...(title !== undefined && { title }),
    ...(input.mainAction !== undefined && { mainAction: input.mainAction }),
    content,
    ...(schema && { schema }),
    ...(expiresAt !== undefined && { expiresAt }),
    waitMs: input.waitMs ?? 0
  }
}

/** Eine neue Anlage braucht ein Ablaufdatum nach `now`; sonst `invalid_input` an `/expiresAt`. */
export const staleExpiry = (request: CreateRequest, now: number): Refusal<'invalid_input'> | undefined =>
  request.expiresAt !== undefined && request.expiresAt <= now ? breach('/expiresAt', 'out_of_range') : undefined

/** Der offene Zustand nach Modus: informativ veröffentlicht oder auf Antwort wartend. */
const openState = (mode: WaitMode): InteractionState => (mode === 'informational' ? 'published' : 'pending')

/** Die neue Interaktion zu einer geprüften Eingabe, Fassung und Revision 1, ohne Ereignisse. */
export function openInteraction(id: InteractionId, owner: Owner, request: CreateRequest): Interaction {
  const { requestKey: _key, waitMs: _wait, ...rest } = request
  return { id, owner, ...rest, version: 1, revision: 1, state: openState(request.mode), events: [], acknowledged: 0 }
}

export const isFinal = (state: InteractionState): boolean => FINAL_STATES.includes(state)

/** Wartet die Frage noch? Nur dann kann sie ablaufen; beantwortet oder endgültig läuft nichts mehr ab. */
export const isOpen = (state: InteractionState): boolean => state === 'pending' || state === 'published'

/** Ist das Ablaufdatum erreicht? Ab genau `expiresAt` gilt die Frage als abgelaufen. */
export const isDue = (interaction: Interaction, now: number): boolean =>
  interaction.expiresAt !== undefined && now >= interaction.expiresAt

/** Der Grund für eine endgültige oder fällige Interaktion; `undefined`, wenn sie offen ist. */
export function finalReason(interaction: Interaction, now: number): Refusal<'expired' | 'closed'> | undefined {
  if (interaction.state === 'expired' || (!isFinal(interaction.state) && isDue(interaction, now)))
    return refuse('expired')
  return isFinal(interaction.state) ? refuse('closed') : undefined
}

/** Hängt ein Ereignis an: nächste Sequenz, Revision plus eins, optional neuer Zustand. */
export function withEvent(
  interaction: Interaction,
  event: InteractionEvent,
  state: InteractionState = interaction.state
): Interaction {
  return { ...interaction, events: [...interaction.events, event], revision: interaction.revision + 1, state }
}

/** Die Felder, die jedes neue Ereignis dieser Interaktion trägt. */
const nextEnvelope = (interaction: Interaction, eventId: InteractionEventId): Envelope => ({
  contract: CONTRACT_VERSION,
  interactionId: interaction.id,
  version: interaction.version,
  sequence: interaction.events.length + 1,
  eventId
})

interface Transition<K extends InteractionEvent['kind'] = InteractionEvent['kind']> {
  interaction: Interaction
  event: EventOf<K>
}

/**
 * Lässt eine offene, unbeantwortete Interaktion ablaufen, sobald `now` das
 * Ablaufdatum erreicht: genau ein Ereignis `expired`. Sonst `undefined`.
 * Eine abgelaufene Wartefrist (waitMs) ist kein Ablauf und keine Antwort.
 */
export function expireIfDue(
  interaction: Interaction,
  now: number,
  eventId: InteractionEventId
): Transition<'expired'> | undefined {
  if (!isOpen(interaction.state) || !isDue(interaction, now)) return undefined
  const event: EventOf<'expired'> = { ...nextEnvelope(interaction, eventId), kind: 'expired', payload: {} }
  return { interaction: withEvent(interaction, event, 'expired'), event }
}

export const closeInputSchema = v.strictObject({
  requestKey: requestKeySchema,
  interactionId: interactionIdSchema,
  revision: counterSchema,
  reason: closeReasonSchema
})

type CloseRequest = v.InferOutput<typeof closeInputSchema>

/** Liest die Argumente von close_interaction, eingepackt: Die Eingabe hat selbst ein Feld `reason`. */
export function readCloseRequest(raw: unknown): { close: CloseRequest } | Refusal<'invalid_input'> {
  const read = v.safeParse(closeInputSchema, raw)
  return read.success ? { close: read.output } : inputBreach(read.issues)
}

/**
 * close_interaction: schließt ohne implizite Zustimmung. Eine veraltete
 * Revision ist `conflict`, eine schon endgültige Interaktion `closed` oder `expired`.
 */
export function closeInteraction(
  interaction: Interaction,
  close: Pick<CloseRequest, 'revision' | 'reason'>,
  eventId: InteractionEventId
): Transition<'closed'> | Refusal<'conflict' | 'closed' | 'expired'> {
  if (interaction.state === 'expired') return refuse('expired')
  if (isFinal(interaction.state)) return refuse('closed')
  if (close.revision !== interaction.revision) return refuse('conflict', '/revision')
  const event: EventOf<'closed'> = {
    ...nextEnvelope(interaction, eventId),
    kind: 'closed',
    payload: { reason: close.reason }
  }
  return { interaction: withEvent(interaction, event, 'closed'), event }
}

export const reviseInputSchema = v.strictObject({
  requestKey: requestKeySchema,
  interactionId: interactionIdSchema,
  baseVersion: counterSchema,
  /** Der ganze neue Inhalt; oder statt seiner `sections` (Ticket 17), nie beide. */
  content: v.optional(v.unknown()),
  sections: v.optional(sectionsSchema),
  title: v.optional(filledText(200)),
  mainAction: v.optional(mainActionSchema),
  schema: v.optional(v.unknown())
})

/**
 * Eine neue Inhaltsfassung (update_interaction): ein vollständiger Inhalt, geprüft wie bei der Anlage, oder
 * Teilersetzungen über Abschnitts-IDs (Ticket 17, `sections.ts`), die erst am Inhalt der gezeigten Fassung entstehen.
 */
interface RevisionRequest {
  requestKey: RequestKey
  interactionId: InteractionId
  baseVersion: number
  title?: string
  mainAction?: string
  content?: Content
  sections?: SectionReplacement[]
  schema?: AnswerSchema
}

/** Liest die Argumente von update_interaction. */
export function readRevisionRequest(
  raw: unknown
): RevisionRequest | Refusal<'invalid_input' | 'unsupported' | 'limit_exceeded'> {
  const frame = v.safeParse(reviseInputSchema, raw)
  if (!frame.success) return inputBreach(frame.issues)
  const { requestKey, interactionId, baseVersion, title, mainAction, sections } = frame.output
  // Genau eines von beiden: ein ganzer Inhalt oder Teilersetzungen.
  if (sections && frame.output.content !== undefined) return breach('/sections', 'unknown_field')
  const read = sections ? { content: undefined } : readContent(frame.output.content)
  if (!('content' in read)) return read
  const { content } = read
  const schema = optionalSchema(frame.output.schema)
  if (schema && 'reason' in schema) return schema
  return {
    requestKey,
    interactionId,
    baseVersion,
    ...(title !== undefined && { title }),
    ...(mainAction !== undefined && { mainAction }),
    ...(content && { content }),
    ...(sections && { sections }),
    ...(schema && { schema })
  }
}

/**
 * Der Inhalt der neuen Fassung: der ganze aus dem Aufruf oder die Teilersetzungen am Inhalt der gezeigten, danach
 * geprüft wie ein ganzer. Eine veraltete Basis ist zuerst `conflict`; die Teilersetzung einer Custom-Seite ist
 * `unsupported` (ihr Paket gehört zur Fassung, Ticket 12), ebenso jede neue Fassung einer Seite mit Antwort im
 * Rahmen (Ticket 20).
 */
export function revisedContent(
  interaction: Interaction,
  request: Pick<RevisionRequest, 'baseVersion' | 'content' | 'sections'>
): { content: Content } | Refusal<'invalid_input' | 'unsupported' | 'limit_exceeded' | 'conflict'> {
  // Eine Seite, deren Option der Rahmen wählt, legt nur die App an (Ticket 20); ihr Stand bekommt keine neue Fassung.
  if (interaction.content.type === 'custom' && interaction.content['answer'] === 'frame') {
    return refuse('unsupported', '/interactionId')
  }
  if (request.content) return { content: request.content }
  if (request.baseVersion !== interaction.version) return refuse('conflict', '/baseVersion')
  if (interaction.content.type === 'custom') return refuse('unsupported', '/sections')
  // Ticket 60: Die Definition einer eigenen Komponente kommt vom Host; ein Abschnitt könnte sie sonst umschreiben.
  if (interaction.content.type === 'component') return refuse('unsupported', '/sections')
  const applied = applySections(interaction.content, request.sections ?? [])
  return 'content' in applied ? readContent(applied.content) : applied
}

/**
 * update_interaction: eine neue, unveränderliche Fassung auf Basis der
 * gezeigten. Eine veraltete `baseVersion` ist `conflict`. Eine schon gegebene
 * Antwort gehört zur alten Fassung: Die Interaktion ist wieder offen und
 * verlangt eine erneute Bestätigung. Ereignisse bleiben, wie sie sind. Titel,
 * Hauptaktion und Nutzschema bleiben, wenn die neue Fassung keine nennt.
 */
export function reviseInteraction(
  interaction: Interaction,
  revision: Pick<RevisionRequest, 'baseVersion' | 'title' | 'mainAction' | 'schema'> & { content: Content },
  now: number
): Interaction | Refusal<'conflict' | 'closed' | 'expired'> {
  const final = finalReason(interaction, now)
  if (final) return final
  if (revision.baseVersion !== interaction.version) return refuse('conflict', '/baseVersion')
  const { title: _title, schema: _schema, mainAction: _mainAction, restoredFrom: _restored, ...kept } = interaction
  // Ein Titel, den der Inhalt ergänzt hatte (Kurzformat), folgt dem neuen Inhalt.
  const derived = interaction.title !== undefined && interaction.title === quickTitleOf(interaction.content)
  const title = revision.title ?? (derived ? quickTitleOf(revision.content) : interaction.title)
  const mainAction = revision.mainAction ?? interaction.mainAction
  const schema = revision.schema ?? interaction.schema
  return {
    ...kept,
    ...(title !== undefined && { title }),
    ...(mainAction !== undefined && { mainAction }),
    content: revision.content,
    ...(schema && { schema }),
    version: interaction.version + 1,
    revision: interaction.revision + 1,
    state: openState(interaction.mode)
  }
}
