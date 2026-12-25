/**
 * Port „Rückfragen des Autopiloten“ (agent-inbox/13): Ein Ticketlauf hat eine Zeile `**Frage:**` geschrieben, und die
 * Inbox hat sie veröffentlicht. Der Koordinator der Inbox hält die Session an und setzt sie mit der Antwort fort; der
 * Wächter des Autopiloten liest, welche Läufe warten. Die Zuordnung kommt aus einem bekannten Lauf des Autopiloten,
 * nie aus der Nachrichtendatei.
 */
import type { QuestionFailure } from '../../shared/agent-inbox/question-failures'
import type { AttachId } from '../../shared/claude/claude-cli'
import type { AbsolutePath, SessionId } from '../../shared/brands'

/**
 * `dismissed`: Die Frage wurde ohne Antwort geschlossen, ihre Unterhaltung ist fort, oder der Lauf des Autopiloten ist
 * zu Ende; der Lauf wartet nicht mehr und geht nicht weiter.
 */
export const QUESTION_PHASES = [
  'active',
  'holding',
  'waiting',
  'resuming',
  'resumed',
  'uncertain',
  'dismissed'
] as const
type AutopilotQuestionPhase = (typeof QUESTION_PHASES)[number]

interface AutopilotAnswerReceipt {
  id: string
  body: string
}

export interface AutopilotQuestionRun {
  ticket: string
  startedAt: number
  /** Der Stand, an den die Frage gebunden ist; `null` an keinen (ein Commit darf dazwischen liegen). */
  checkout: string | null
  cwd: AbsolutePath
  sessionId: SessionId
  actor: string
  threadId: string
  questionId: string
  /** Die wievielte Zeile `**Frage:**` des Tickets es ist, ab 1. */
  line: number
  phase: AutopilotQuestionPhase
  stoppedId?: AttachId | undefined
  answer?: AutopilotAnswerReceipt | undefined
  /** Wann die Session fortgesetzt wurde: Bis die Liste sie als arbeitend zeigt, vergeht noch etwas. */
  resumedAt?: number | undefined
  /** Die Antwort ging sicher nicht hinaus, und warum; Wort in `failures.refusals` und `inbox.questions.runEnded`. */
  failure?: QuestionFailure | undefined
}

/** Ein beendeter Lauf: fortgesetzt, unklar oder ohne Antwort geschlossen; jeder andere wartet noch. */
export const finishedQuestion = ({ phase }: Pick<AutopilotQuestionRun, 'phase'>): boolean =>
  phase === 'resumed' || phase === 'uncertain' || phase === 'dismissed'

type Change = Pick<Partial<AutopilotQuestionRun>, 'phase' | 'stoppedId' | 'answer' | 'resumedAt' | 'failure'>

/** Was die Inbox beim Anmelden nennt; die Phase setzt der Speicher. */
export type AutopilotQuestionRequest = Omit<
  AutopilotQuestionRun,
  'phase' | 'stoppedId' | 'answer' | 'resumedAt' | 'failure'
>

export interface AutopilotQuestionRuns {
  list(root: AbsolutePath): Promise<readonly AutopilotQuestionRun[]>
  find(root: AbsolutePath, questionId: string): Promise<AutopilotQuestionRun | undefined>
  /** Atomar nur, wenn der gespeicherte Lauf noch genau `expected` ist. */
  update(root: AbsolutePath, expected: AutopilotQuestionRun, change: Change): Promise<boolean>
  /** Meldet eine veröffentlichte Frage an, wiederholbar: Eine bekannte bleibt, wie sie ist (`known`). */
  register(root: AbsolutePath, request: AutopilotQuestionRequest): Promise<'registered' | 'known' | 'unavailable'>
}

/** Eine neue Zeile `**Frage:**` im Ticket eines offenen Laufs; alles außer dem Text kommt aus dem Lauf. */
export type AutopilotQuestionAsk = Pick<AutopilotQuestionRun, 'ticket' | 'startedAt' | 'cwd' | 'sessionId' | 'line'> & {
  title: string
  text: string
}

/**
 * Stellt die Frage dem Nutzer und meldet den Lauf an, wiederholbar. `unavailable`: Es geht hier nicht, etwa ohne
 * Inbox. `later`: Es geht nur gerade nicht, etwa bei gesperrtem Stamm. Wirft nie.
 */
export type AskAutopilotQuestion = (
  root: AbsolutePath,
  ask: AutopilotQuestionAsk
) => Promise<'asked' | 'later' | 'unavailable'>
