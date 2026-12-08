/**
 * Die Rückfrage beim Beenden der App, wenn Sessions laufen (app-rahmen/27). Sie
 * erscheint in der Oberfläche eines Fensters wie die übrigen Rückfragen der App.
 * Nur ohne ein Fenster mit bereiter Oberfläche fragt die App mit einer Meldung
 * des Systems (ADR 0011).
 */
import { BrowserWindow, type WebContents } from 'electron'
import { app as appContract, QUIT_CHOICES, type QuitChoice, type QuitQuestion } from '../shared/contract/app'
import { messages } from '../shared/i18n/current'
import { publish } from './ipc/publish'
import type { Page } from './ports/page'
import { showMessage } from './message-box'
import { windowQuestions } from './window-question'
import { environmentOf, focusWindowOf } from './windows'

const questions = windowQuestions<QuitChoice>('cancel')

/** Nur das Fenster, das gefragt wurde, darf antworten. */
export const quitAnswerReceived = questions.answer

/** Eine Oberfläche, die eine Frage zeigen und beantworten kann. */
function ready(contents: Page): boolean {
  return !contents.isDestroyed() && !contents.isCrashed() && !contents.isLoading()
}

/**
 * Wo gefragt wird: im Fenster mit dem Fokus, sonst in einem Umgebungs-Fenster
 * (dort laufen die Sessions, um die es geht), sonst in einem anderen offenen.
 * `undefined`: Kein Fenster hat eine bereite Oberfläche.
 */
export function questionWindow(
  focused: BrowserWindow | null,
  all: BrowserWindow[],
  isEnvironment: (contents: WebContents) => boolean
): BrowserWindow | undefined {
  const open = all.filter((window) => !window.isDestroyed())
  const order = [focused, ...open.filter((window) => isEnvironment(window.webContents)), ...open]
  return order.find((window): window is BrowserWindow =>
    !!window && !window.isDestroyed() && ready(window.webContents))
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
  const response = await showMessage(null, {
    type: 'question',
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
  const window = questionWindow(BrowserWindow.getFocusedWindow(), BrowserWindow.getAllWindows(),
    (contents) => environmentOf(contents) !== null)
  if (!window) return askNatively(question)
  const contents = window.webContents
  focusWindowOf(contents)
  return questions.ask(contents, (requestId) => publish(contents, appContract.quitQuestion, { requestId, ...question }))
}
