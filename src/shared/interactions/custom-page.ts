/**
 * Die erste Custom-Seite mit einer einzelnen Auswahl (agent-driven-interactions/04,
 * vertrag.md „Custom liefert … ein im zugewiesenen Arbeitsbereich aufgelöstes
 * Manifest“): Inhaltstyp `custom` mit einem Paketordner relativ zur Umgebung,
 * der HTML-Datei des Einstiegs und genau einer Frage mit ihren Optionen.
 *
 * Die Frage steht im Inhalt des Agenten, nicht im Gast: Der App-Rahmen zeigt
 * Frage, Option und Vorschau aus diesem Inhalt. Der Gast meldet nur, welche
 * Option gewählt ist (`GuestProposal`); daraus wird hier die Antwort. Inline-HTML
 * (`html`) geht seit Ticket 12 denselben Weg wie ein Paket (`pageSourceOf`).
 */
import * as v from 'valibot'
import type { InteractionEvent } from './events'
import { checkAnswer, type AnswerSchema } from './answer-schema'
import { fileRequestsSchema } from './file-access'
import { networkRequestsSchema } from './network-access'
import type { GuestProposal } from './guest-bridge'
import { filledText, localIdSchema } from './ids'
import type { Content, Interaction } from './interaction'
import { breach, inputBreach, refuse, type Refusal } from './reasons'
import { composeValuesSchema, type ComposeValues } from './quick/compose-tree'
import type { GrillingAnswer } from './quick/grilling-round'
import { quickSentAnswersOf, quickSentValuesOf } from './quick/read'

/** Ein Name im Paketpfad: wie im Gastpaket, ohne Punktdatei, ohne `..`. */
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/
const MAX_DEPTH = 8

const isSegment = (segment: string): boolean => SEGMENT.test(segment) && !segment.endsWith('.')

/** Ein Ordner relativ zur Umgebung, aus einfachen Namen mit `/`; nie absolut. */
const isPackagePath = (path: string): boolean => {
  const segments = path.split('/')
  return segments.length <= MAX_DEPTH && segments.every(isSegment)
}

/**
 * Der Ordner der Kopien des Studios im Projekt (agent-driven-interactions/20), neben `prototypes/`. Als einziger
 * Punktordner darf er ein Paket sein, und nur für eine Seite, die die App anlegt (`answer: 'frame'`, das ein Agent
 * nie setzt): So kommt eine Kopie mit Skript und Stil vollständig als neue Frage zurück (Review B6).
 */
export const STUDIO_IMPORTS_FOLDER = '.minimap/studio/imports'

/** Ein Ordner unter `STUDIO_IMPORTS_FOLDER`, genau eine Ebene tief. */
const isStudioImport = (path: string): boolean => {
  const rest = path.startsWith(`${STUDIO_IMPORTS_FOLDER}/`) ? path.slice(STUDIO_IMPORTS_FOLDER.length + 1) : ''
  return isSegment(rest)
}

const packageSchema = v.pipe(v.string(), v.maxLength(1_024))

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

/** Höchstens so lang ist Inline-HTML (Ticket 12); größere Seiten kommen als Paket. */
const INLINE_MAX = 256 * 1024

const customPageSchema = v.pipe(
  v.strictObject({
    type: v.literal('custom'),
    /** Der Paketordner relativ zur Umgebung; oder `html` (Ticket 12), genau eines von beiden. */
    package: v.exactOptional(packageSchema),
    /** Inline-HTML (Ticket 12): wird als `index.html` zum Stand, wie ein Paket mit nur dieser Datei. */
    html: v.exactOptional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(INLINE_MAX))),
    entry: v.optional(entrySchema, 'index.html'),
    question: questionSchema,
    /** Dateien der Umgebung, die die Seite als Kopie braucht; jede erst nach Freigabe im Rahmen (Ticket 10). */
    files: v.exactOptional(fileRequestsSchema),
    /** Netzaufrufe, die der Host nach Freigabe im Rahmen für die Seite abruft (Ticket 35). */
    network: v.exactOptional(networkRequestsSchema),
    /**
     * `frame` (Ticket 20): Die Option wählt der App-Rahmen, nicht der Gast, etwa bei einem Studio-Stand zur
     * Entscheidung. Nur die App setzt das Feld; vom Agenten ist es `unsupported` (`agentRefusal` im Gateway).
     */
    answer: v.exactOptional(v.literal('frame'))
  }),
  v.forward(
    v.check(
      ({ package: path, answer }) =>
        path === undefined || isPackagePath(path) || (answer === 'frame' && isStudioImport(path))
    ),
    ['package']
  ),
  v.check((page) => (page.package === undefined) !== (page.html === undefined)),
  v.check((page) => page.html === undefined || page.entry === 'index.html')
)

/** Der Inhalt einer Custom-Seite mit einer Auswahl. */
export type CustomPage = v.InferOutput<typeof customPageSchema>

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
  if (!read.success) return inputBreach(read.issues, '/content')
  const { question } = read.output
  const rejected = schema && question.options.some((option) => checkAnswer(schema, { [question.id]: option.id }))
  return rejected ? breach('/schema', 'schema_mismatch') : read.output
}

/** Woher der Stand der Seite kommt (Ticket 12): ihr Paketordner oder ihr Inline-HTML. */
export const pageSourceOf = (page: CustomPage): { packagePath: string } | { inline: string } =>
  page.package === undefined ? { inline: page.html ?? '' } : { packagePath: page.package }

/** Ob der App-Rahmen die Option der Seite wählt (Ticket 20); dann zählt kein Vorschlag des Gastes. */
export const answersInFrame = (interaction: Interaction): boolean => pageOf(interaction)?.answer === 'frame'

/** Die Seite einer gespeicherten Interaktion oder `undefined`, wenn sie keine ist. */
export function pageOf(interaction: Interaction): CustomPage | undefined {
  const page = readCustomPage(interaction.content)
  return 'reason' in page ? undefined : page
}

/**
 * Die Option, die ein Vorschlag des Gastes meint: eine Auswahl zur Frage der
 * Seite mit genau einer Option, die es gibt. Sonst `undefined`; bei einer Seite,
 * deren Option der Rahmen wählt (Ticket 20), immer.
 */
export function optionOfProposal(page: CustomPage, proposal: GuestProposal): string | undefined {
  if (page.answer === 'frame') return undefined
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
  /** Die gesendeten Werte eines Compose-Baums, je Blatt-ID (Ticket 11). */
  values?: ComposeValues
  /** Die gesendeten Antworten einer Fragerunde mit Kommentaren (Ticket 16); die Werte allein verlieren sie. */
  answers?: GrillingAnswer[]
  text?: string
  delivery: 'stored' | 'delivered'
}

const SENT_KINDS: readonly InteractionEvent['kind'][] = ['answer', 'declined', 'custom_answer']

/**
 * Die letzte Antwort des Nutzers zur aktuellen Fassung: „Gespeichert“, bis
 * `ackThrough` ihre Sequenz erreicht, dann „Zugestellt“. `questionId` ist das
 * Feld der Antwort mit der gewählten Option (bei einem Kurztyp dessen Antwortfeld);
 * ohne `questionId` ist die ganze Antwort die Werte eines Compose-Baums.
 */
export function sentAnswerOf(interaction: Interaction, questionId?: string): SentAnswer | undefined {
  const event = interaction.events.findLast(
    (item) => item.version === interaction.version && SENT_KINDS.includes(item.kind)
  )
  if (!event) return undefined
  const delivery = event.sequence <= interaction.acknowledged ? 'delivered' : 'stored'
  if (event.kind === 'custom_answer') return { kind: 'custom_answer', text: event.payload.text, delivery }
  if (event.kind !== 'answer') return { kind: 'declined', delivery }
  if (questionId === undefined) {
    // Kurztypen mit eigener Nutzlast (Ticket 44) lesen ihre Werte selbst zurück.
    const own = quickSentValuesOf(interaction.content, event.payload)
    const answers = quickSentAnswersOf(interaction.content, event.payload)
    if (own) return { kind: 'answer', values: own, ...(answers && { answers }), delivery }
    const values = v.safeParse(composeValuesSchema, event.payload)
    return { kind: 'answer', ...(values.success && { values: values.output }), delivery }
  }
  const chosen = event.payload[questionId]
  return { kind: 'answer', ...(typeof chosen === 'string' && { optionId: chosen }), delivery }
}
