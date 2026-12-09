/**
 * Fragt die Oberfläche eines Fensters, ob es sich schließen lässt. Sie fragt
 * bei ungespeicherten Änderungen nach und antwortet erst, wenn der Nutzer
 * entschieden hat.
 */
import { app } from '../../shared/contract/app'
import { messages } from '../../shared/i18n/current'
import { publish } from '../page/publish'
import type { Page } from '../ports/page'
import type { DialogHost } from '../ports/host-dialog'
import { windowQuestions } from '../page/window-question'
import type { ScopeOf } from '../page/window-scope'

// Ein Fenster, das schließt, abstürzt oder neu lädt, hat nichts mehr zu verlieren.
const questions = windowQuestions(true)

/** Antwortet die Oberfläche nicht, fragt das System, ob das Fenster trotzdem schließen soll. */
async function askNatively(contents: Page, dialog: Pick<DialogHost, 'message'>): Promise<boolean> {
  const text = messages().dialogs.leaveUnanswered
  const response = await dialog.message(contents, {
    kind: 'question',
    message: text.message,
    detail: text.detail,
    buttons: [text.leave, text.stay],
    defaultId: 1,
    cancelId: 1
  })
  return response === 0
}

/** `true`: Das Fenster darf sich schließen. */
export function askToLeave(contents: Page, dialog: Pick<DialogHost, 'message'>, scopeOf: ScopeOf): Promise<boolean> {
  if (contents.isDestroyed() || contents.isCrashed() || contents.isLoading()) {
    return Promise.resolve(true)
  }
  return questions.ask(
    contents,
    scopeOf,
    (requestId) => publish(contents, app.leaveRequested, requestId),
    () => askNatively(contents, dialog)
  )
}

/** Nur das Fenster, das gefragt wurde, antwortet. */
export const answerLeave = questions.answer
