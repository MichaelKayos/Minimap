/**
 * Fragt die Oberfläche eines Fensters, ob es sich schließen lässt. Sie fragt
 * bei ungespeicherten Änderungen nach und antwortet erst, wenn der Nutzer
 * entschieden hat.
 */
import { leaveRequested } from '../shared/contract/app'
import { publish } from './ipc/publish'
import type { Page } from './ports/page'
import { windowQuestions } from './window-question'

// Ein Fenster, das schließt, abstürzt oder neu lädt, hat nichts mehr zu verlieren.
const questions = windowQuestions(true)

/** `true`: Das Fenster darf sich schließen. */
export function askToLeave(contents: Page): Promise<boolean> {
  if (contents.isDestroyed() || contents.isCrashed() || contents.isLoading()) {
    return Promise.resolve(true)
  }
  return questions.ask(contents, (requestId) => publish(contents, leaveRequested, requestId))
}

/** Nur das Fenster, das gefragt wurde, antwortet. */
export const answerLeave = questions.answer
