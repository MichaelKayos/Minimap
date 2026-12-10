/**
 * Die Rückfrage beim Beenden der App, wenn Sessions laufen (app-rahmen/27). Sie
 * erscheint in der Oberfläche eines Fensters wie die übrigen Rückfragen der App.
 * Nur ohne ein Fenster mit bereiter Oberfläche fragt die App mit einer Meldung
 * des Systems (ADR 0011).
 */
import { app as appContract, QUIT_CHOICES, type QuitChoice, type QuitQuestion } from '../../shared/contract/app'
import { messages } from '../../shared/i18n/current'
import { publish } from '../page/publish'
import type { Page } from '../ports/page'
import type { DialogHost } from '../ports/host-dialog'
import type { WindowRegistry } from '../ports/window-registry'
import { windowQuestions } from '../page/window-question'
import type { ScopeOf } from '../page/window-scope'

/** Eine Oberfläche, die eine Frage zeigen und beantworten kann. */
function ready(page: Page): boolean {
  return !page.isDestroyed() && !page.isCrashed() && !page.isLoading()
}

/**
 * Wo gefragt wird: im Fenster mit dem Fokus, sonst in einem Umgebungs-Fenster
 * (dort laufen die Sessions, um die es geht), sonst in einem anderen offenen.
 * `undefined`: Kein Fenster hat eine bereite Oberfläche.
 */
export function questionPage(
  focused: Page | null,
  all: Page[],
  isEnvironment: (page: Page) => boolean
): Page | undefined {
  const order = [focused, ...all.filter(isEnvironment), ...all]
  return order.find((page): page is Page => !!page && ready(page))
}

function questionText(count: number): Omit<QuitQuestion, 'requestId'> {
  const text = messages().dialogs.quit
  return {
    message: text.stillRunning(count),
    detail: text.stillRunningDetail,
    keep: text.keep,
    stop: text.stopAll(count),
    cancel: text.cancel
  }
}

/** Die Meldung des Systems, wenn kein Fenster fragen kann. */
async function askNatively(
  question: Omit<QuitQuestion, 'requestId'>,
  dialog: Pick<DialogHost, 'message'>
): Promise<QuitChoice> {
  const response = await dialog.message(null, {
    kind: 'question',
    message: question.message,
    detail: question.detail,
    buttons: [question.keep, question.stop, question.cancel],
    defaultId: 0,
    cancelId: 2
  })
  return QUIT_CHOICES[response] ?? 'cancel'
}

/** Was die Rückfrage braucht: den Dialog des Systems und die offenen Fenster. */
export interface QuitQuestionHost {
  dialog: Pick<DialogHost, 'message'>
  windows: Pick<WindowRegistry, 'focusedPage' | 'pages' | 'environmentOf' | 'focusPage'>
  scopeOf: ScopeOf
}

/** Die Rückfrage mit ihren offenen Fragen; ein Zustand für die ganze App, im Zusammenbau gebaut (technik/170). */
export function createQuitQuestion() {
  const questions = windowQuestions<QuitChoice>('cancel')

  function askQuit(count: number, { dialog, windows, scopeOf }: QuitQuestionHost): Promise<QuitChoice> {
    const question = questionText(count)
    const page = questionPage(windows.focusedPage(), windows.pages(), (open) => windows.environmentOf(open) !== null)
    if (!page) return askNatively(question, dialog)
    windows.focusPage(page.id)
    return questions.ask(
      page,
      scopeOf,
      (requestId) => publish(page, appContract.quitQuestion, { requestId, ...question }),
      // Die Oberfläche antwortet nicht: Das System fragt.
      () => askNatively(question, dialog)
    )
  }

  return {
    askQuit,
    /** Nur das Fenster, das gefragt wurde, darf antworten. */
    quitAnswerReceived: questions.answer
  }
}

export type QuitQuestions = ReturnType<typeof createQuitQuestion>
