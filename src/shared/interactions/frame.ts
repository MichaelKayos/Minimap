/**
 * Der vertrauenswürdige App-Rahmen einer Custom-Seite als reine Entscheidungen
 * (agent-driven-interactions/04, bedienung.md, Q25, Q26, Q38, Q53): was der
 * Rahmen zeigt (Frage, lokale Auswahl, gesendete Antwort mit Statuswort) und
 * welche Übermittlung eine Aktion des Nutzers ergibt.
 *
 * Eine Auswahl bleibt ein lokaler Entwurf; erst „Senden“ macht daraus ein
 * Ereignis `answer`. „Ablehnen“ ergibt `declined`, die eigene Antwort
 * `custom_answer`. Die `eventId` entsteht einmal je Aktion im Rahmen; ein
 * zweiter Klick mit derselben ID ergibt kein zweites Ereignis.
 */
import * as v from 'valibot'
import type { SessionId } from '../brands'
import type { C4Model } from './c4/model'
import type { QuizFrame } from './quick/quiz'
import type { QuizRunView } from './quiz-run-view'
import type { QuizShared } from './quiz-share'
import type { CheckpointView } from './checkpoint'
import { answerOf, answersInFrame, sentAnswerOf, type FrameAction, type SentAnswer } from './custom-page'
import { frameQuestionOf, type FrameQuestion } from './frame-question'
import type { QuickTypeName } from './quick/index'
import { composeValuesSchema, type ComposeNode, type ComposeValues } from './quick/compose-tree'
import { answersInValues } from './quick/quick-type'
import type { GrillingAnswer, GrillingDraft } from './quick/grilling-round'
import type { GrillingFrame } from './quick/grilling-steps'
import type { ReportFrame } from './quick/report'
import type { AdrFrame } from './quick/adr'
import type { StyleFrame } from './quick/style'
import type { ComponentFrame } from './quick/component'
import type { Annotation } from './annotations'
import type { InteractionEventId } from './ids'
import { isFinal, type Interaction, type InteractionState } from './interaction'
import type { Purpose } from './purposes'
import type { DeliveryStatus } from './delivery'
import { refuse, type Refusal } from './reasons'

/** Eine Frage im App-Rahmen, wie die Oberfläche sie zeigt; nie der Inhalt des Gastes. */
export interface FrameItem {
  interactionId: string
  version: number
  title?: string
  sessionId: SessionId
  /** Der Anbieter der Session, die fragte; für ihren Namen, wenn die Liste der Sessions sie nicht kennt. */
  principal?: string
  state: InteractionState
  question: FrameQuestion['question']
  /** Der Baustein, den der Rahmen selbst rendert (Kurztyp, Q89); fehlt bei einer Custom-Seite im Gast. */
  block?: QuickTypeName
  /** Die empfohlene Option eines Bausteins; keine Vorauswahl. */
  recommendedId?: string
  /** Die Option der lokalen Auswahl im Gast, nur für die gezeigte Fassung. */
  draft?: string
  /** Die lokalen Werte eines Compose-Baums je Blatt-ID, nur für die gezeigte Fassung (Ticket 11). */
  values?: ComposeValues
  /** Der Compose-Baum, den der Baustein zeigt; fehlt bei Custom-Seite und Kurztyp. */
  compose?: ComposeNode[]
  /** Thema und Richtungen einer Stilauswahl (Ticket 47); ihr Entwurf steht als Ganzes in `values`. */
  style?: StyleFrame
  /** Das C4-Modell, das der Baustein `architecture` zeigt (Ticket 50); fehlt bei jedem anderen. */
  architecture?: C4Model
  /** Die Aufgaben eines Quiz ohne Lösung (Ticket 28); fehlt bei jedem anderen Baustein. */
  quiz?: QuizFrame
  /** Der lokale Lauf eines Quiz: Start, Aufgabe, Übersicht oder Auswertung, berechnet im Hauptprozess (Ticket 28). */
  quizRun?: QuizRunView
  /** Die geteilten Versuche eines Quiz mit Umfang und Zustellung (Ticket 29); fehlt, solange keiner geteilt ist. */
  quizShared?: QuizShared
  /** Die Schritte einer Fragerunde (Ticket 15); fehlt bei jedem anderen Baustein. */
  grilling?: GrillingFrame
  /** Der lokale Entwurf der Fragerunde, nur für die gezeigte Fassung; ohne beginnt die Runde leer. */
  round?: GrillingDraft
  /** Befunde, Belege und Prüfungen eines Berichts (Ticket 30); nur zum Lesen, ohne Antwort. */
  report?: ReportFrame
  /** Modellstand und ADR-Datei einer Architekturentscheidung (Ticket 53); fehlt bei jedem anderen Baustein. */
  adr?: AdrFrame
  /** Komponente und Version einer eigenen Komponente (Ticket 60); fehlt bei jedem anderen Baustein. */
  component?: ComponentFrame
  sent?: SentAnswer
  /** Die Beschriftung der Hauptaktion, die der Agent vorschlägt (Q54); ohne: die der App. */
  mainAction?: string
  /** Die Folgeaktion, die der Gast vorschlägt; erst eine Bestätigung im Rahmen sendet sie. */
  proposal?: GuestRequest
  /** Ob der Gast dieser Frage gerade in diesem Fenster liegt; fehlt, wenn ihn kein Fenster zeigt. */
  shownHere?: boolean
  /** Ob das Dokument des Gastes fertig geladen ist; fehlt ohne Gast. */
  guestReady?: boolean
  /** Quiz oder Bericht (agent-driven-interactions/07); fehlt bei einer Entscheidung. */
  purpose?: Exclude<Purpose, 'decision'>
  /** Die letzte gespeicherte Änderung in ms seit der Epoche (Zeitfilter der Liste, 07); fehlt, solange unbekannt. */
  changedAt?: number
  /** Ein unbestätigter Zustellauftrag der Frage (auch einer Korrektur) mit seinem Stand (Ticket 07, 08); fehlt ohne. */
  pendingDelivery?: DeliveryStatus
  /** Warum der Gast dieses Fensters endete, ohne dass der Rahmen schloss (Ticket 09); fehlt, solange er lebt. */
  guestEnded?: GuestEnd
  /**
   * Eine neue Fassung dieser Seite in der Veröffentlichungsprüfung (Ticket 12, Q63): wird geprüft oder wurde
   * gesperrt. Die gezeigte Fassung bleibt bis zum Wechsel bedienbar; fehlt ohne neue Fassung.
   */
  nextVersion?: NextVersion
  /** Werte des Entwurfs, die eine neue Fassung zur erneuten Prüfung markierte (Ticket 17); fehlt ohne. */
  recheck?: string[]
  /** Die Markierungen mit Kommentar jeder Fassung, verwaiste gekennzeichnet (Ticket 18); fehlt ohne. */
  annotations?: Annotation[]
  /** Die Felder der gezeigten Fassung, die der Agent live liest (Ticket 18); fehlt ohne Freigabe. */
  live?: string[]
  /** Die Option dieser Custom-Seite wählt der Rahmen, nicht ihr Gast (Ticket 20, Studio-Stand); fehlt sonst. */
  frameAnswer?: true
}

/** Der Stand einer neuen Fassung in der Veröffentlichungsprüfung (Ticket 12). */
export const NEXT_VERSION_STEPS = ['checking', 'blocked'] as const
export type NextVersion = (typeof NEXT_VERSION_STEPS)[number]

/**
 * Wie ein Gast endete, während sein Rahmen offen blieb (Ticket 09): abgestürzt, vom Nutzer beendet (hängende
 * Seite) oder als inaktiv entladen. Der nächste Gast bekommt den Checkpoint zurück.
 */
export const GUEST_ENDS = ['crashed', 'stopped', 'unloaded'] as const
export type GuestEnd = (typeof GUEST_ENDS)[number]

/** Eine vorgeschlagene Folgeaktion des Gastes. */
export interface GuestRequest {
  action: string
  data: Record<string, string | number | boolean | null>
}

/** Was nur der Rahmen weiß: Vorschlag des Gastes, ob dieses Fenster den Gast hat, und wann der Stand gespeichert wurde. */
type LocalParts = Pick<
  FrameItem,
  | 'proposal'
  | 'shownHere'
  | 'guestReady'
  | 'changedAt'
  | 'pendingDelivery'
  | 'guestEnded'
  | 'values'
  | 'nextVersion'
  | 'quizRun'
  | 'quizShared'
  | 'round'
  | 'recheck'
  | 'annotations'
  | 'live'
>

/** Was die gezeigte Frage an Baustein, Baum und Inhalt mitbringt; Fehlendes entfällt. */
function shownPartsOf(shown: NonNullable<ReturnType<typeof frameQuestionOf>>): Partial<FrameItem> {
  return {
    ...(shown.block && { block: shown.block }),
    ...(shown.recommendedId !== undefined && { recommendedId: shown.recommendedId }),
    ...(shown.compose && { compose: shown.compose }),
    ...(shown.style && { style: shown.style }),
    ...(shown.architecture && { architecture: shown.architecture }),
    ...(shown.quiz && { quiz: shown.quiz }),
    ...(shown.grilling && { grilling: shown.grilling }),
    ...(shown.report && { report: shown.report }),
    ...(shown.adr && { adr: shown.adr }),
    ...(shown.component && { component: shown.component })
  }
}

/** Die Frage im Rahmen oder `undefined`, wenn die Interaktion weder Custom-Seite noch Kurztyp mit Baustein ist. */
export function frameItemOf(interaction: Interaction, draft?: string, local: LocalParts = {}): FrameItem | undefined {
  const shown = frameQuestionOf(interaction)
  if (!shown) return undefined
  const sent = sentAnswerOf(interaction, answersInValues(shown) ? undefined : shown.question.id)
  return {
    interactionId: interaction.id,
    version: interaction.version,
    ...(interaction.title !== undefined && { title: interaction.title }),
    sessionId: interaction.owner.sessionId,
    principal: interaction.owner.principal,
    state: interaction.state,
    question: shown.question,
    ...shownPartsOf(shown),
    ...(draft !== undefined && { draft }),
    ...(sent && { sent }),
    ...(interaction.mainAction !== undefined && { mainAction: interaction.mainAction }),
    ...(interaction.purpose !== 'decision' && { purpose: interaction.purpose }),
    ...(answersInFrame(interaction) && { frameAnswer: true as const }),
    ...local
  }
}

/** Die lokale Auswahl einer Fassung, wie sie im Checkpoint steht (Q33); nie an den Agenten. */
export interface LocalDraft {
  version: number
  /** Die eine Option einer Custom-Seite oder von choice. */
  optionId?: string
  /** Die Werte je Blatt eines Compose-Baums (Ticket 11); ein alter Entwurf hat nur `optionId`. */
  values?: ComposeValues
  /** Der Entwurf einer Fragerunde (Ticket 15): Zweige je Frage, Übersprungenes, Schritt und Übersicht. */
  round?: GrillingDraft
  /**
   * Werte, die eine neue Fassung zur erneuten Prüfung markierte (Ticket 17, `draft-carry.ts`): Blatt-IDs, die Option
   * oder bei einem ganzen Entwurf die Frage-ID. Gesendet wird erst, wenn keine mehr offen ist.
   */
  recheck?: string[]
}

const draftAnswersSchema = v.pipe(
  v.strictObject({
    option: v.exactOptional(v.pipe(v.string(), v.regex(/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/))),
    values: v.exactOptional(composeValuesSchema),
    recheck: v.exactOptional(v.pipe(v.array(v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))), v.maxLength(200))),
    version: v.pipe(v.number(), v.safeInteger(), v.minValue(1))
  }),
  v.check((answers) => answers.option !== undefined || answers.values !== undefined)
)

/** Die Ansicht einer Fragerunde: ihre Zweige und ihr Schritt, dazu Fassung, Übersprungenes und Übersicht. */
const roundView = (version: number, { branches, skipped, step, overview }: GrillingDraft): CheckpointView => ({
  ...(step !== undefined && { step }),
  branches,
  round: { version, skipped, ...(overview && { overview }) }
})

/** Die Ansicht mit der lokalen Auswahl als aktiver, unbestätigter Zweig der Frage. */
const answerView = (questionId: string, draft: LocalDraft): CheckpointView => ({
  branches: {
    active: {
      [questionId]: {
        answers: {
          ...(draft.optionId !== undefined && { option: draft.optionId }),
          ...(draft.values && { values: draft.values }),
          ...(draft.recheck && draft.recheck.length > 0 && { recheck: draft.recheck }),
          version: draft.version
        },
        confirmed: false
      }
    },
    inactive: {}
  }
})

/**
 * Die Ansicht mit der lokalen Auswahl als aktiver, unbestätigter Zweig der Frage; eine Fragerunde (Ticket 15)
 * bringt ihre eigenen Zweige mit.
 */
export const draftView = (questionId: string, draft: LocalDraft): CheckpointView =>
  draft.round ? roundView(draft.version, draft.round) : answerView(questionId, draft)

/** Die lokale Auswahl aus einer gespeicherten Ansicht; `undefined`, wenn keine passt. */
export function draftOfView(view: CheckpointView | undefined, questionId: string): LocalDraft | undefined {
  if (view?.round) {
    const { version, skipped, overview } = view.round
    const step = view.step === undefined ? {} : { step: view.step }
    return { version, round: { branches: view.branches, skipped, ...step, ...(overview && { overview }) } }
  }
  const branch = view?.branches.active[questionId]
  const read = v.safeParse(draftAnswersSchema, branch?.answers)
  if (!read.success || branch?.confirmed) return undefined
  const { version, option, values, recheck } = read.output
  return {
    version,
    ...(option !== undefined && { optionId: option }),
    ...(values && { values }),
    ...(recheck && recheck.length > 0 && { recheck })
  }
}

/** Ob der Rahmen die Frage zeigt: offen oder mit einer Antwort, deren Zustellung noch aussteht. */
export function shownInFrame(item: FrameItem): boolean {
  if (item.state === 'pending') return true
  return item.sent?.delivery === 'stored' && item.state !== 'closed' && item.state !== 'expired'
}

/** Eine Aktion des Nutzers im Rahmen, mit der Fassung, die er gesehen hat. */
export interface FrameSend {
  action: FrameAction
  version: number
  eventId: InteractionEventId
  /** Bei `send`: die Auswahl, die der Rahmen zeigte. */
  optionId?: string
  /** Bei `send` eines Compose-Baums: die Werte, die der Rahmen zeigte (Ticket 11). */
  values?: ComposeValues
  /** Bei `send` einer Fragerunde: die Antworten, die die Vorschau zeigte (Ticket 15). */
  answers?: GrillingAnswer[]
  /** Nur bei `own`: der eigene Text. */
  text?: string
}

/**
 * Die Übermittlung für `submitResponse` aus einer Aktion. `send` braucht eine
 * lokale Auswahl; ohne sie oder bei einer endgültigen Frage gibt es nichts zu senden.
 * Eingepackt, weil eine Übermittlung selbst Felder wie `reason` tragen könnte. Eine
 * schon bekannte `eventId` ergibt die gespeicherte Übermittlung (Doppelklick).
 */
export function submissionOf(
  interaction: Interaction,
  send: FrameSend,
  draft: string | undefined
): { submission: Record<string, unknown> } | Refusal<'invalid_input' | 'closed' | 'expired' | 'conflict'> {
  const known = interaction.events.find((event) => event.eventId === send.eventId)
  // Derselbe Klick noch einmal: dieselbe Übermittlung, `submitResponse` erkennt die Wiederholung.
  if (known)
    return { submission: { eventId: known.eventId, version: known.version, kind: known.kind, payload: known.payload } }
  const base = { eventId: send.eventId, version: send.version }
  if (interaction.state === 'expired') return refuse('expired')
  if (isFinal(interaction.state)) return refuse('closed')
  if (send.action === 'decline') return { submission: { ...base, kind: 'declined', payload: {} } }
  if (send.action === 'own')
    return { submission: { ...base, kind: 'custom_answer', payload: { text: send.text ?? '' } } }
  // Gesendet wird nur, was der Rahmen zeigte: Eine inzwischen andere Auswahl im Gast ist `conflict`.
  if (send.optionId === undefined) return refuse('invalid_input', '/optionId')
  if (send.optionId !== draft) return refuse('conflict', '/optionId')
  const payload = answerOf(interaction, draft)
  return payload ? { submission: { ...base, kind: 'answer', payload } } : refuse('invalid_input', '/draft')
}
