/**
 * Die Rückfrage vor dem Beenden einer Session, gezeigt in der Oberfläche des
 * Fensters, das beenden will, statt als Meldung des Systems.
 */
import type { WindowConnection } from '../ports/connection'
import { sessions } from '../../shared/contract/sessions'
import { publish } from '../page/publish'
import type { StopQuestion } from '../../shared/session'
import { windowQuestions } from '../page/window-question'
import type { ScopeOf } from '../page/connection-scope'

/** Die Rückfrage mit ihren offenen Fragen; ein Zustand für alle Fenster, im Zusammenbau gebaut (architecture/94). */
export function createStopQuestion() {
  const questions = windowQuestions(false)

  return {
    /** `true`: Der Nutzer will beenden. */
    askStop(owner: WindowConnection, scopeOf: ScopeOf, question: Omit<StopQuestion, 'requestId'>): Promise<boolean> {
      return questions.ask(owner, scopeOf, (requestId) =>
        publish(owner, sessions.stopQuestion, { requestId, ...question })
      )
    },
    /** Nur das Fenster, das gefragt wurde, darf antworten. */
    stopAnswerReceived: questions.answer
  }
}

export type StopQuestions = ReturnType<typeof createStopQuestion>
