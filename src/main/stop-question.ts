/**
 * Die Rückfrage vor dem Beenden, gezeigt in der Oberfläche des Fensters, das
 * beenden will, statt als Meldung des Systems. Sie endet immer: Schließt,
 * stürzt oder lädt das Fenster neu, gilt sie als abgebrochen.
 */
import type { WebContents } from 'electron'
import { sessions } from '../shared/contract/sessions'
import { publish } from './ipc/publish'
import type { StopQuestion } from '../shared/session'

interface OpenQuestion {
  owner: WebContents
  answer(confirmed: boolean): void
}

/** Die offenen Rückfragen, nach ihrer Nummer. */
const questions = new Map<number, OpenQuestion>()
let lastQuestion = 0

/** Nur das Fenster, das gefragt wurde, darf antworten. */
export function stopAnswerReceived(requestId: number, confirmed: boolean, from: WebContents): void {
  const question = questions.get(requestId)
  if (question?.owner === from) question.answer(confirmed)
}

/** `true`: Der Nutzer will beenden. */
export function askStop(owner: WebContents, question: Omit<StopQuestion, 'requestId'>): Promise<boolean> {
  if (owner.isDestroyed()) return Promise.resolve(false)
  const requestId = ++lastQuestion
  return new Promise((resolve) => {
    const cancel = (): void => done(false)
    function done(confirmed: boolean): void {
      if (!questions.delete(requestId)) return
      owner.off('destroyed', cancel)
      owner.off('render-process-gone', cancel)
      owner.off('did-navigate', cancel)
      resolve(confirmed)
    }
    questions.set(requestId, { owner, answer: done })
    owner.once('destroyed', cancel)
    owner.once('render-process-gone', cancel)
    // Nach dem Neuladen kennt das Fenster die Frage nicht mehr.
    owner.once('did-navigate', cancel)
    publish(owner, sessions.stopQuestion, { requestId, ...question })
  })
}
