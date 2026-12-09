/**
 * Die Rückfrage vor dem Beenden einer Session, gezeigt in der Oberfläche des
 * Fensters, das beenden will, statt als Meldung des Systems.
 */
import type { Page } from './ports/page'
import { sessions } from '../shared/contract/sessions'
import { publish } from './page/publish'
import type { StopQuestion } from '../shared/session'
import { windowQuestions } from './page/window-question'

const questions = windowQuestions(false)

/** Nur das Fenster, das gefragt wurde, darf antworten. */
export const stopAnswerReceived = questions.answer

/** `true`: Der Nutzer will beenden. */
export function askStop(owner: Page, question: Omit<StopQuestion, 'requestId'>): Promise<boolean> {
  return questions.ask(owner, (requestId) => publish(owner, sessions.stopQuestion, { requestId, ...question }))
}
