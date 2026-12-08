/**
 * Die Rückfrage vor dem Beenden einer Session, gezeigt in der Oberfläche des
 * Fensters, das beenden will, statt als Meldung des Systems.
 */
import type { WebContents } from 'electron'
import { sessions } from '../shared/contract/sessions'
import { publish } from './ipc/publish'
import type { StopQuestion } from '../shared/session'
import { windowQuestions } from './window-question'

const questions = windowQuestions(false)

/** Nur das Fenster, das gefragt wurde, darf antworten. */
export const stopAnswerReceived = questions.answer

/** `true`: Der Nutzer will beenden. */
export function askStop(owner: WebContents, question: Omit<StopQuestion, 'requestId'>): Promise<boolean> {
  return questions.ask(owner, (requestId) => publish(owner, sessions.stopQuestion, { requestId, ...question }))
}
