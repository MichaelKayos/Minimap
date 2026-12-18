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
import type { CheckpointView } from './checkpoint'
import { answerOf, pageOf, sentAnswerOf, type FrameAction, type PageQuestion, type SentAnswer } from './custom-page'
import type { InteractionEventId } from './ids'
import { isFinal, type Interaction, type InteractionState } from './interaction'
import { refuse, type Refusal } from './reasons'

/** Eine Frage im App-Rahmen, wie die Oberfläche sie zeigt; nie der Inhalt des Gastes. */
export interface FrameItem {
  interactionId: string
  version: number
  title?: string
  sessionId: SessionId
  state: InteractionState
  question: PageQuestion
  /** Die Option der lokalen Auswahl im Gast, nur für die gezeigte Fassung. */
  draft?: string
  sent?: SentAnswer
  /** Die Beschriftung der Hauptaktion, die der Agent vorschlägt (Q54); ohne: die der App. */
  mainAction?: string
  /** Die Folgeaktion, die der Gast vorschlägt; erst eine Bestätigung im Rahmen sendet sie. */
  proposal?: GuestRequest
  /** Ob der Gast dieser Frage gerade in diesem Fenster liegt; fehlt, wenn ihn kein Fenster zeigt. */
  shownHere?: boolean
  /** Ob das Dokument des Gastes fertig geladen ist; fehlt ohne Gast. */
  guestReady?: boolean
}

/** Eine vorgeschlagene Folgeaktion des Gastes. */
export interface GuestRequest {
  action: string
  data: Record<string, string | number | boolean | null>
}

/** Was nur der Rahmen weiß: Vorschlag des Gastes und ob dieses Fenster den Gast hat. */
type LocalParts = Pick<FrameItem, 'proposal' | 'shownHere' | 'guestReady'>

/** Die Frage im Rahmen oder `undefined`, wenn die Interaktion keine Custom-Seite ist. */
export function frameItemOf(interaction: Interaction, draft?: string, local: LocalParts = {}): FrameItem | undefined {
  const page = pageOf(interaction)
  if (!page) return undefined
  const sent = sentAnswerOf(interaction)
  return {
    interactionId: interaction.id,
    version: interaction.version,
    ...(interaction.title !== undefined && { title: interaction.title }),
    sessionId: interaction.owner.sessionId,
    state: interaction.state,
    question: page.question,
    ...(draft !== undefined && { draft }),
    ...(sent && { sent }),
    ...(interaction.mainAction !== undefined && { mainAction: interaction.mainAction }),
    ...local
  }
}

/** Die lokale Auswahl einer Fassung, wie sie im Checkpoint steht (Q33); nie an den Agenten. */
export interface LocalDraft {
  version: number
  optionId: string
}

const draftAnswersSchema = v.strictObject({
  option: v.pipe(v.string(), v.regex(/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/)),
  version: v.pipe(v.number(), v.safeInteger(), v.minValue(1))
})

/** Die Ansicht mit der lokalen Auswahl als aktiver, unbestätigter Zweig der Frage. */
export const draftView = (questionId: string, draft: LocalDraft): CheckpointView => ({
  branches: {
    active: { [questionId]: { answers: { option: draft.optionId, version: draft.version }, confirmed: false } },
    inactive: {}
  }
})

/** Die lokale Auswahl aus einer gespeicherten Ansicht; `undefined`, wenn keine passt. */
export function draftOfView(view: CheckpointView | undefined, questionId: string): LocalDraft | undefined {
  const branch = view?.branches.active[questionId]
  const read = v.safeParse(draftAnswersSchema, branch?.answers)
  return read.success && !branch?.confirmed ? { version: read.output.version, optionId: read.output.option } : undefined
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
