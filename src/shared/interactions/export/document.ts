/**
 * Der Exportstand einer Interaktion (agent-driven-interactions/24; Q35, Q40; sicherheit.md „Für HTML-Export nur
 * eigenständige Ressourcen ohne App-Brücke, Rechte oder Geheimnisse bündeln. Vor aktivem Fremdcode warnen. PDF und
 * PNG zeigen den ausgewählten Stand. JSON exportiert nur gewählte Daten“; vertrag.md „Exporte … dürfen diese Grenze
 * nicht umgehen“). Rein, ohne Dateisystem und ohne Uhr.
 *
 * Ein Exportstand entsteht aus genau einer gemerkten Fassung und nur aus benannten Feldern: Titel, Zweck, Modus,
 * Stufe, Status, Fassung, Inhalt und Nutzschema. Nie darin: Besitzer (Session, Anbieter, Pfade der Umgebung),
 * requestKeys, Zustellstand, Freigaben, Live-Felder, Tokens. JSON ist dieser Stand selbst; HTML entsteht aus ihm
 * (`html.ts`), PDF und PNG aus genau diesem HTML. So zeigen alle vier denselben Stand.
 *
 * Private Teile nur nach ausdrücklicher Auswahl: Antworten (`answers`), der Lösungsschlüssel eines Quiz (`quizKey`)
 * und seine Versuche (`quizAttempts`). Bestätigte Aufträge (`request`-Ereignisse) gehen bewusst nie mit (I16, Ticket 24
 * unter Comments): Ein eigener Teil änderte den Exportvertrag. Ohne `quizKey` steht ein Quiz so im Export, wie der Rahmen es zeigt
 * (`quizFrameOf`): ohne Lösung, Erklärung, Beleg und Hinweistext, und Versuche ohne Bewertung je Aufgabe.
 *
 * Eine Custom-Seite bringt eigenen Code mit. Der Export nimmt ihn nicht mit (weder `html` noch Paketpfad), dazu
 * nicht die erbetenen Dateien, Netzaufrufe und die App-Antwort; er kennzeichnet sie als aktiven Inhalt
 * (`active: 'embedded_code'`).
 */
import * as v from 'valibot'
import type { AnswerSchema } from '../answer-schema'
import type { InteractionEvent } from '../events'
import type { InteractionEventId, InteractionId } from '../ids'
import type { Interaction, InteractionState } from '../interaction'
import type { Level, Purpose, WaitMode } from '../purposes'
import type { CheckpointView } from '../checkpoint'
import { QUICK_TYPE_NAMES } from '../quick'
import { quizContentSchema } from '../quick/quiz-content'
import { isRecord } from '../../util/as-object'
import { quizFrameOf } from '../quick/quiz'
import type { QuizScoreRecord } from '../quiz-attempt'
import type { StoredVersion } from '../versions'

/** `svg` und `model` nur für eine Architekturansicht (Ticket 52): eine Sicht als SVG und das Modell als JSON. */
export const EXPORT_FORMATS = ['html', 'pdf', 'png', 'json', 'svg', 'model'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]

/**
 * Warum ein Export nicht geschah: kein Weg zum Schreiben oder Darstellen, Format, Fassung oder fremde Frage; dazu
 * fehlendes Schreibrecht am Ziel (`denied`, I17) und eine Seite über der Grenze der Darstellung (`too_large`, I18).
 * Die beiden letzten gibt es nur im Export, nicht in den Gründen der MCP-Werkzeuge.
 */
export const EXPORT_REASONS = [
  'unavailable',
  'unsupported',
  'invalid_input',
  'unauthorized',
  'denied',
  'too_large'
] as const
export type ExportReason = (typeof EXPORT_REASONS)[number]

/** Ein Export, der nicht geschah, mit Grund und Stelle. */
export interface ExportRefusal<R extends ExportReason = ExportReason> {
  reason: R
  path?: string
}

/** Die Dateiendung je Format. */
export const EXPORT_EXTENSIONS: Readonly<Record<ExportFormat, string>> = {
  html: 'html',
  pdf: 'pdf',
  png: 'png',
  json: 'json',
  svg: 'svg',
  model: 'json'
}

/**
 * Was ein Export ohne App nicht kann, vorab benannt, in fester Folge: Er ist eine statische Ansicht ohne Bedienung
 * (`static_view`), ohne Netzaufrufe (`no_network`), ohne Dateien des Projekts (`no_files`) und ohne Skripte
 * (`no_script`). Die letzten drei nennt er nur, wo die Interaktion so etwas hat.
 */
export const OFFLINE_LIMITS = ['static_view', 'no_network', 'no_files', 'no_script'] as const
export type OfflineLimit = (typeof OFFLINE_LIMITS)[number]

/** Was der Nutzer ausdrücklich mitnimmt; jede Angabe ist Pflicht, damit nichts stillschweigend mitgeht. */
export const exportSelectionSchema = v.strictObject({
  answers: v.boolean(),
  quizKey: v.boolean(),
  quizAttempts: v.boolean()
})
export type ExportSelection = v.InferOutput<typeof exportSelectionSchema>

/** Nichts Privates: die Vorgabe, bis der Nutzer etwas auswählt. */
export const NOTHING_PRIVATE: ExportSelection = { answers: false, quizKey: false, quizAttempts: false }

/** Der Name des Formats in der JSON-Datei und im HTML (`<meta name="minimap-export">`). */
export const EXPORT_FORMAT_NAME = 'minimap-interaction-export'
const EXPORT_FORMAT_VERSION = 1

/** Ein abgegebener Quizversuch im Export: Antworten und Bewertung, ohne Samen, Schlüsselabdruck und Hinweise. */
interface ExportedAttempt {
  attemptId: string
  mode: string
  answers: Record<string, unknown>
  score: unknown
}

export interface ExportDocument {
  format: typeof EXPORT_FORMAT_NAME
  formatVersion: typeof EXPORT_FORMAT_VERSION
  /**
   * Die Kennung des Stands: Frage, Fassung und bei einem Bericht seine Revision. HTML (`<meta>`), PDF und PNG tragen
   * dieselbe, auch wenn sie zu verschiedenen Zeiten exportiert wurden.
   */
  snapshot: string
  interactionId: InteractionId
  title?: string
  purpose: Purpose
  mode: WaitMode
  level: Level
  state: InteractionState
  version: number
  /** Ob die Fassung die gezeigte ist; eine frühere ist ein Stand aus dem Verlauf. */
  current: boolean
  /** Wann der Speicher die Fassung zuerst sah, in ms seit der Epoche. */
  savedAt: number
  /** Wann exportiert wurde, in ms seit der Epoche. */
  exportedAt: number
  contentType: string
  content: Record<string, unknown>
  schema?: AnswerSchema
  /** Was der Nutzer ausdrücklich mitnahm. */
  selection: ExportSelection
  /** Antworten an den Agenten zu dieser Fassung, nur mit `selection.answers`; eine Korrektur ersetzt ihre Antwort. */
  answers?: ExportedAnswer[]
  /** Quizversuche dieser Fassung und geteilte Ergebnisse, nur mit `selection.quizAttempts`. */
  quizAttempts?: ExportedAttempt[]
  quizResults?: { sequence: number; payload: unknown }[]
  /** Eine Custom-Seite: Ihr Code fehlt im Export, die Kennzeichnung bleibt. */
  active?: 'embedded_code'
  limits: OfflineLimit[]
}

interface ExportedAnswer {
  kind: 'answer' | 'custom_answer'
  sequence: number
  payload: unknown
  /** Die Sequenz der Korrektur, die diese Antwort ersetzt (`correction` mit `supersedes`). */
  correctedBy?: number
}

/** Was eine Interaktion an privaten Teilen hat; nur diese bietet die Auswahl an. */
interface ExportOffer {
  answers: boolean
  quizKey: boolean
  quizAttempts: boolean
}

/** Was die Vorschau vor dem Export nennt: Auswahl, aktiver Inhalt, Grenzen ohne App und mögliche Formate. */
export interface ExportPreview {
  offer: ExportOffer
  limits: OfflineLimit[]
  active?: 'embedded_code'
  formats: ExportFormat[]
}

const isQuiz = (content: StoredVersion['content']) => content.type === 'quiz'
/**
 * Alles außer einem registrierten Kurztyp bringt eigenen Code mit (wie in `templates/clean.ts`): eine Custom-Seite
 * oder ein Typ, den die App nicht kennt. Davon gehen nur Typ und Frage hinaus.
 */
const isCustom = (content: StoredVersion['content']) => !QUICK_TYPE_NAMES.some((name) => name === content.type)

/** Von aktivem Inhalt nur Typ und Frage; Code, Paket, Freigabewünsche und App-Antwort nie. */
const activeContentOf = (content: StoredVersion['content']): Record<string, unknown> => ({
  type: content.type,
  ...(isRecord(content['question']) && { question: structuredClone(content['question']) })
})

/** Der Inhalt ohne Lösung (Quiz ohne `quizKey`) und ohne Code (Custom-Seite). */
function exportedContent(content: StoredVersion['content'], selection: ExportSelection): Record<string, unknown> {
  if (isCustom(content)) return activeContentOf(content)
  if (isQuiz(content) && !selection.quizKey) {
    const read = v.safeParse(quizContentSchema, content)
    // Ein unlesbares Quiz geht ohne Aufgaben hinaus: Was davon Lösung ist, lässt sich nicht sicher trennen.
    return read.success
      ? { type: 'quiz', title: read.output.title, ...quizFrameOf(read.output) }
      : { type: 'quiz', ...(typeof content['title'] === 'string' && { title: content['title'] }) }
  }
  return structuredClone(content)
}

/** Die Antworten der Fassung, jede in ihrer letzten Korrektur. */
function answersOf(events: readonly InteractionEvent[], version: number): ExportedAnswer[] {
  const ofVersion = events.filter((event) => event.version === version)
  const corrections = new Map(
    ofVersion.flatMap((event) => (event.kind === 'correction' ? [[event.supersedes, event] as const] : []))
  )
  /** Die letzte Korrektur in der Kette, die bei `eventId` beginnt. */
  const lastCorrection = (eventId: InteractionEventId) => {
    let found = corrections.get(eventId)
    for (let next = found && corrections.get(found.eventId); next; next = corrections.get(next.eventId)) found = next
    return found
  }
  return ofVersion.flatMap((event): ExportedAnswer[] => {
    if (event.kind !== 'answer' && event.kind !== 'custom_answer') return []
    const correction = lastCorrection(event.eventId)
    if (!correction) return [{ kind: event.kind, sequence: event.sequence, payload: structuredClone(event.payload) }]
    const { payload } = correction
    const corrected: ExportedAnswer =
      'answer' in payload
        ? { kind: 'answer', sequence: event.sequence, payload: structuredClone(payload.answer) }
        : { kind: 'custom_answer', sequence: event.sequence, payload: { text: payload.text } }
    return [{ ...corrected, correctedBy: correction.sequence }]
  })
}

const resultsOf = (events: readonly InteractionEvent[], version: number) =>
  events.flatMap((event) =>
    event.version === version && event.kind === 'quiz_result'
      ? [{ sequence: event.sequence, payload: structuredClone(event.payload) }]
      : []
  )

/** Die Bewertung ohne `tasks`: Status und Punkte je Aufgabe verrieten zu jeder Antwort die Lösung (B10). */
function scoreWithoutKey(score: QuizScoreRecord): Record<string, unknown> {
  if (score.state === 'no_scorable_tasks') return { state: score.state }
  const { tasks: _tasks, ...total } = score
  return structuredClone(total)
}

/** Die abgegebenen Versuche der Fassung; die Bewertung je Aufgabe nur mit dem Lösungsschlüssel (`keyed`). */
const attemptsOf = (view: CheckpointView | undefined, version: number, keyed = false): ExportedAttempt[] =>
  (view?.quiz?.attempts ?? [])
    .filter((attempt) => attempt.quizVersion === version)
    .map(({ attemptId, mode, answers, score }) => ({
      attemptId,
      mode,
      answers: structuredClone(answers),
      score: keyed ? structuredClone(score) : scoreWithoutKey(score)
    }))

/** Ob der Inhalt etwas nennt, das der Export ohne App nicht mitbringt. */
function limitsOf(content: StoredVersion['content']): OfflineLimit[] {
  const has = (key: string) => content[key] !== undefined
  const custom = isCustom(content)
  const limits: Record<OfflineLimit, boolean> = {
    static_view: true,
    no_network: has('network'),
    no_files: has('files'),
    no_script: custom
  }
  return OFFLINE_LIMITS.filter((limit) => limits[limit])
}

/** Frage, Fassung und bei einem Bericht seine Revision. */
function snapshotOf(id: InteractionId, content: StoredVersion['content'], version: number): string {
  const revision =
    content.type === 'report' && typeof content['revision'] === 'string' ? content['revision'] : undefined
  return revision === undefined ? `${id}/v${version}` : `${id}/v${version}/${revision}`
}

/** Was die Auswahl zu dieser Interaktion und Fassung anbieten kann. */
export function exportOfferOf(
  interaction: Pick<Interaction, 'events'>,
  stored: Pick<StoredVersion, 'version' | 'content'>,
  view: CheckpointView | undefined
): ExportOffer {
  const quiz = isQuiz(stored.content)
  return {
    answers: answersOf(interaction.events, stored.version).length > 0,
    quizKey: quiz,
    quizAttempts:
      quiz && (attemptsOf(view, stored.version).length > 0 || resultsOf(interaction.events, stored.version).length > 0)
  }
}

interface DocumentSource {
  interaction: Pick<Interaction, 'id' | 'purpose' | 'mode' | 'level' | 'state' | 'version' | 'events'>
  stored: StoredVersion
  view: CheckpointView | undefined
  selection: ExportSelection
  exportedAt: number
}

/** Der Exportstand einer gemerkten Fassung mit der Auswahl des Nutzers. */
export function exportDocumentOf({ interaction, stored, view, selection, exportedAt }: DocumentSource): ExportDocument {
  const offer = exportOfferOf(interaction, stored, view)
  // Gewählt zählt nur, was die Interaktion auch hat: Eine Auswahl ohne Gegenstand bleibt aus.
  const chosen: ExportSelection = {
    answers: selection.answers && offer.answers,
    quizKey: selection.quizKey && offer.quizKey,
    quizAttempts: selection.quizAttempts && offer.quizAttempts
  }
  const { content } = stored
  return {
    format: EXPORT_FORMAT_NAME,
    formatVersion: EXPORT_FORMAT_VERSION,
    snapshot: snapshotOf(interaction.id, content, stored.version),
    interactionId: interaction.id,
    ...(stored.title !== undefined && { title: stored.title }),
    purpose: interaction.purpose,
    mode: interaction.mode,
    level: interaction.level,
    state: interaction.state,
    version: stored.version,
    current: stored.version === interaction.version,
    savedAt: stored.savedAt,
    exportedAt,
    contentType: content.type,
    content: exportedContent(content, chosen),
    ...(stored.schema && { schema: structuredClone(stored.schema) }),
    selection: chosen,
    ...(chosen.answers && { answers: answersOf(interaction.events, stored.version) }),
    ...(chosen.quizAttempts && {
      quizAttempts: attemptsOf(view, stored.version, chosen.quizKey),
      quizResults: resultsOf(interaction.events, stored.version)
    }),
    ...(isCustom(content) && { active: 'embedded_code' as const }),
    limits: limitsOf(content)
  }
}

/** Die JSON-Datei des Exports: der Stand selbst, eingerückt, mit Zeilenende. */
export const exportJson = (document: ExportDocument): string => `${JSON.stringify(document, null, 2)}\n`

/** Der Dateiname, den der Speicherdialog vorschlägt: Titel oder ID, Fassung und Endung. */
export function exportFileName(
  document: Pick<ExportDocument, 'title' | 'interactionId' | 'version'>,
  format: ExportFormat
) {
  const base = (document.title ?? document.interactionId)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')
  // Das Modell-JSON liegt neben dem Export-JSON derselben Fassung, ohne es zu überschreiben.
  const suffix = format === 'model' ? '-model' : ''
  return `${base || document.interactionId}-v${document.version}${suffix}.${EXPORT_EXTENSIONS[format]}`
}
