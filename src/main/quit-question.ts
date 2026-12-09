/**
 * Die Rückfrage beim Beenden der App, wenn Sessions laufen (app-rahmen/27). Sie
 * erscheint in der Oberfläche eines Fensters wie die übrigen Rückfragen der App.
 * Nur ohne ein Fenster mit bereiter Oberfläche fragt die App mit einer Meldung
 * des Systems (ADR 0011).
 */
import { app as appContract, QUIT_CHOICES, type QuitChoice, type QuitQuestion } from '../shared/contract/app'
import { messages } from '../shared/i18n/current'
import { publish } from './ipc/publish'
import type { Page } from './ports/page'
import { dialogHost } from './system-host'
import { windowQuestions } from './window-question'
import { windowRegistry } from './window-registry'

const questions = windowQuestions<QuitChoice>('cancel')

/** Nur das Fenster, das gefragt wurde, darf antworten. */
export const quitAnswerReceived = questions.answer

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
async function askNatively(question: Omit<QuitQuestion, 'requestId'>): Promise<QuitChoice> {
  const response = await dialogHost().message(null, {
    kind: 'question',
    message: question.message,
    detail: question.detail,
    buttons: [question.keep, question.stop, question.cancel],
    defaultId: 0,
    cancelId: 2
  })
  return QUIT_CHOICES[response] ?? 'cancel'
}

/** Was mit `count` laufenden Sessions geschehen soll, wenn die App endet. */
export function askQuit(count: number): Promise<QuitChoice> {
  const question = questionText(count)
  const windows = windowRegistry()
  const page = questionPage(windows.focusedPage(), windows.pages(), (open) => windows.environmentOf(open) !== null)
  if (!page) return askNatively(question)
  windows.focusPage(page.id)
  return questions.ask(
    page,
    (requestId) => publish(page, appContract.quitQuestion, { requestId, ...question }),
    // Die Oberfläche antwortet nicht: Das System fragt.
    () => askNatively(question)
  )
}
