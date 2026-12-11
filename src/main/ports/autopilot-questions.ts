import type { AttachId } from '../../shared/claude/claude-cli'
import type { AbsolutePath, SessionId } from '../../shared/brands'

export type AutopilotQuestionPhase = 'active' | 'holding' | 'waiting' | 'resuming' | 'resumed' | 'uncertain'

export interface AutopilotAnswerReceipt {
  id: string
  body: string
}

/** Diese Zuordnung kommt aus einem bekannten Lauf des Autopiloten, nie aus der Nachrichtendatei. */
export interface AutopilotQuestionRun {
  ticket: string
  startedAt: number
  checkout: string | null
  cwd: AbsolutePath
  sessionId: SessionId
  actor: string
  threadId: string
  questionId: string
  phase: AutopilotQuestionPhase
  stoppedId?: AttachId | undefined
  answer?: AutopilotAnswerReceipt | undefined
}

type Change = Pick<Partial<AutopilotQuestionRun>, 'phase' | 'stoppedId' | 'answer'>

/** Der Wächter hält holding/waiting/resuming als offenen Lauf und zeigt seinen Link zur Frage. */
export interface AutopilotQuestionRuns {
  find(root: AbsolutePath, questionId: string): Promise<AutopilotQuestionRun | undefined>
  /** Atomar nur für denselben Lauf, dieselbe Phase und dieselbe Antwort speichern. */
  update(root: AbsolutePath, expected: AutopilotQuestionRun, change: Change): Promise<boolean>
}
