/**
 * Die erste Custom-Seite mit einer einzelnen Auswahl (agent-driven-interactions/04,
 * vertrag.md „Custom liefert … ein im zugewiesenen Arbeitsbereich aufgelöstes
 * Manifest“): Inhaltstyp `custom` mit einem Paketordner relativ zur Umgebung,
 * der HTML-Datei des Einstiegs und genau einer Frage mit ihren Optionen.
 *
 * Die Frage steht im Inhalt des Agenten, nicht im Gast: Der App-Rahmen zeigt
 * Frage, Option und Vorschau aus diesem Inhalt. Der Gast meldet nur, welche
 * Option gewählt ist (`GuestProposal`); daraus wird hier die Antwort. Inline-HTML
 * und geprüfte Pakete folgen mit Ticket 12.
 */
import * as v from 'valibot'
import type { InteractionEvent } from './events'
import { checkAnswer, type AnswerSchema } from './answer-schema'
import type { GuestProposal } from './guest-bridge'
import { filledText, localIdSchema } from './ids'
import type { Content, Interaction } from './interaction'
import { invalidInput, refuse, type Refusal } from './reasons'

/** Ein Name im Paketpfad: wie im Gastpaket, ohne Punktdatei, ohne `..`. */
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/
const MAX_DEPTH = 8

const isSegment = (segment: string): boolean => SEGMENT.test(segment) && !segment.endsWith('.')

/** Ein Ordner relativ zur Umgebung, aus einfachen Namen mit `/`; nie absolut. */
const packageSchema = v.pipe(
  v.string(),
  v.maxLength(1_024),
  v.check((path) => {
    const segments = path.split('/')
    return segments.length <= MAX_DEPTH && segments.every(isSegment)
  })
)

/** Die HTML-Datei des Einstiegs im Paket; als `EntryPath` markiert, weil der Rahmen sie dem Browser-Host so übergibt. */
const entrySchema = v.pipe(
  v.string(),
  v.check((name) => isSegment(name) && /\.html?$/i.test(name)),
  v.brand('EntryPath')
)

const questionSchema = v.pipe(
  v.strictObject({
    id: localIdSchema,
    text: v.exactOptional(filledText(2_000)),
    options: v.pipe(
      v.array(v.strictObject({ id: localIdSchema, label: filledText(200) })),
      v.minLength(2),
      v.maxLength(50)
    )
  }),
  v.check(({ options }) => new Set(options.map((option) => option.id)).size === options.length)
)

const customPageSchema = v.strictObject({
  type: v.literal('custom'),
  package: packageSchema,
  entry: v.optional(entrySchema, 'index.html'),
  question: questionSchema
})

/** Der Inhalt einer Custom-Seite mit einer Auswahl. */
export type CustomPage = v.InferOutput<typeof customPageSchema>
export type PageQuestion = CustomPage['question']

/**
 * Der Inhalt als Custom-Seite; ein anderer Typ ist `unsupported`, eine falsche
 * Form `invalid_input`. Mit Nutzschema muss jede Option der Seite eine gültige
 * Antwort `{ <Frage>: <Option> }` ergeben (Q24), sonst `invalid_input` an
 * `/schema`: Eine Option, die das Schema ablehnt, könnte nie gesendet werden.
 */
export function readCustomPage(
  content: Content,
  schema?: AnswerSchema
): CustomPage | Refusal<'unsupported' | 'invalid_input'> {
  if (content.type !== 'custom') return refuse('unsupported', '/content/type')
  const read = v.safeParse(customPageSchema, content)
  if (!read.success) return invalidInput(read.issues, '/content')
  const { question } = read.output
  const rejected = schema && question.options.some((option) => checkAnswer(schema, { [question.id]: option.id }))
  return rejected ? refuse('invalid_input', '/schema') : read.output
}

/** Die Seite einer gespeicherten Interaktion oder `undefined`, wenn sie keine ist. */
export function pageOf(interaction: Interaction): CustomPage | undefined {
  const page = readCustomPage(interaction.content)
  return 'reason' in page ? undefined : page
}

/**
 * Die Option, die ein Vorschlag des Gastes meint: eine Auswahl zur Frage der
 * Seite mit genau einer Option, die es gibt. Sonst `undefined`.
 */
export function optionOfProposal(page: CustomPage, proposal: GuestProposal): string | undefined {
  if (proposal.kind !== 'selection' || proposal.questionId !== page.question.id) return undefined
  const [optionId, ...more] = proposal.optionIds
  if (more.length > 0 || !page.question.options.some((option) => option.id === optionId)) return undefined
  return optionId
}

/** Die strukturierte Antwort zu einer Option: `{ <Frage>: <Option> }`, geprüft am Nutzschema, falls es eines gibt. */
export function answerOf(interaction: Interaction, optionId: string): Record<string, string> | undefined {
  const page = pageOf(interaction)
  if (!page?.question.options.some((option) => option.id === optionId)) return undefined
  const payload = { [page.question.id]: optionId }
  return interaction.schema && checkAnswer(interaction.schema, payload) ? undefined : payload
}

/** Was der Nutzer im App-Rahmen tut: die Auswahl senden, ablehnen oder eine eigene Antwort geben. */
export const FRAME_ACTIONS = ['send', 'decline', 'own'] as const
export type FrameAction = (typeof FRAME_ACTIONS)[number]

/** Was zuletzt für die gezeigte Fassung gesendet wurde und ob der Agent den Empfang bestätigt hat. */
export interface SentAnswer {
  kind: 'answer' | 'declined' | 'custom_answer'
  optionId?: string
  text?: string
  delivery: 'stored' | 'delivered'
}

const SENT_KINDS: readonly InteractionEvent['kind'][] = ['answer', 'declined', 'custom_answer']

/**
 * Die letzte Antwort des Nutzers zur aktuellen Fassung: „Gespeichert“, bis
 * `ackThrough` ihre Sequenz erreicht, dann „Zugestellt“.
 */
export function sentAnswerOf(interaction: Interaction): SentAnswer | undefined {
  const event = interaction.events.findLast(
    (item) => item.version === interaction.version && SENT_KINDS.includes(item.kind)
  )
  if (!event) return undefined
  const delivery = event.sequence <= interaction.acknowledged ? 'delivered' : 'stored'
  if (event.kind === 'custom_answer') return { kind: 'custom_answer', text: event.payload.text, delivery }
  if (event.kind !== 'answer') return { kind: 'declined', delivery }
  const page = pageOf(interaction)
  const chosen = page && event.payload[page.question.id]
  return { kind: 'answer', ...(typeof chosen === 'string' && { optionId: chosen }), delivery }
}
