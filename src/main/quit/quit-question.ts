/**
 * Die Rückfrage beim Beenden der App, wenn Sessions laufen (app-rahmen/27). Sie
 * erscheint in der Oberfläche eines Fensters wie die übrigen Rückfragen der App.
 * Nur ohne ein Fenster mit bereiter Oberfläche fragt die App mit einer Meldung
 * des Systems (ADR 0011).
 */
import { app as appContract, type QuitChoice, type QuitQuestion } from '../../shared/contract/app'
import { messages } from '../../shared/i18n/current'
import { publish } from '../page/publish'
import type { WindowConnection } from '../ports/connection'
import type { DialogHost } from '../ports/host-dialog'
import type { WindowRegistry } from '../ports/window-registry'
import { readyToAsk, windowQuestions } from '../page/window-question'
import type { ScopeOf } from '../page/connection-scope'

/**
 * Wo gefragt wird: im Fenster mit dem Fokus, sonst in einem Umgebungs-Fenster
 * (dort laufen die Sessions, um die es geht), sonst in einem anderen offenen.
 * `undefined`: Kein Fenster hat eine bereite Oberfläche.
 */
export function questionPage(
  focused: WindowConnection | null,
  all: WindowConnection[],
  isEnvironment: (page: WindowConnection) => boolean
): WindowConnection | undefined {
  const order = [focused, ...all.filter(isEnvironment), ...all]
  return order.find((page): page is WindowConnection => !!page && readyToAsk(page))
}

/**
 * Die Texte der Rückfrage beim Beenden. Ohne Shells genau wie vor terminal/44.
 * Mit laufender Session hängt der Titel die Shells an; ohne Session nennt er
 * nur sie, und es gibt nur „Minimap beenden“ und „Abbrechen“ (Entscheidung 20: kein Erklärsatz).
 * `work`: je Erweiterung mit laufender Arbeit ihr Satz, was endet (erweiterungen/08, Inbox: ihre Turns).
 */
export function questionText(
  count: number,
  shells = 0,
  work: readonly string[] = [],
  native = 0
): Omit<QuitQuestion, 'requestId'> {
  const text = messages().dialogs.quit
  const shellText = messages().dialogs.shells
  if (native) {
    const base =
      count || shells || work.length
        ? questionText(count, shells, work)
        : { message: shellText.quitButton + '?', keep: shellText.quitButton, cancel: text.cancel }
    return {
      ...base,
      message: base.message + ' ' + text.nativeClosing(native),
      focusCancel: true,
      ...(count ? { detail: text.nativeDetail, keep: text.keepTerminals } : {})
    }
  }
  if (!count) {
    const message = work.length
      ? [shells ? shellText.closing(shells) : '', ...work, shellText.quitButton + '?'].filter(Boolean).join(' ')
      : shellText.quit(shells)
    return { message, keep: shellText.quitButton, cancel: text.cancel, focusCancel: true }
  }
  const question = {
    message: text.stillRunning(count),
    detail: text.stillRunningDetail,
    keep: text.keep,
    stop: text.stopAll(count),
    cancel: text.cancel
  }
  const closing = [shells ? shellText.closing(shells) : '', ...work].filter(Boolean)
  return closing.length
    ? { ...question, message: [question.message, ...closing].join(' '), focusCancel: true }
    : question
}

/** Die Texte der Rückfrage beim Schließen eines Fensters mit Shells, in denen ein Programm läuft. */
export function closeWindowText(shells: number, native = 0): Omit<QuitQuestion, 'requestId'> {
  const text = messages().dialogs.shells
  return {
    message: native
      ? [
          shells ? text.closeWindow(shells) : text.closeButton + '?',
          messages().dialogs.quit.nativeClosing(native)
        ].join(' ')
      : text.closeWindow(shells),
    keep: text.closeButton,
    cancel: messages().dialogs.quit.cancel,
    focusCancel: true
  }
}

/**
 * Die Texte der Rückfrage vor dem Abschalten einer Erweiterung mit laufender Arbeit (erweiterungen/08): wie beim
 * Beenden ohne Session, nur endet die Erweiterung statt der App.
 */
function switchOffText(name: string, work: readonly string[]): Omit<QuitQuestion, 'requestId'> {
  const button = messages().dialogs.switchOff(name)
  return {
    message: [...work, button + '?'].join(' '),
    keep: button,
    cancel: messages().dialogs.quit.cancel,
    focusCancel: true
  }
}

/**
 * Die Meldung des Systems, wenn kein Fenster fragen kann. Die Knöpfe gelten nach
 * ihrer Wahl, nicht nach ihrer Stelle: Ohne `stop` ist der zweite „Abbrechen“.
 */
async function askNatively(
  question: Omit<QuitQuestion, 'requestId'>,
  dialog: Pick<DialogHost, 'message'>,
  parent: WindowConnection | null = null
): Promise<QuitChoice> {
  const choices: QuitChoice[] = question.stop === undefined ? ['keep', 'cancel'] : ['keep', 'stop', 'cancel']
  const labels: Record<QuitChoice, string> = { keep: question.keep, stop: question.stop ?? '', cancel: question.cancel }
  const cancelId = choices.indexOf('cancel')
  const response = await dialog.message(parent, {
    kind: 'question',
    message: question.message,
    ...(question.detail === undefined ? {} : { detail: question.detail }),
    buttons: choices.map((choice) => labels[choice]),
    defaultId: question.focusCancel ? cancelId : 0,
    cancelId
  })
  return choices[response] ?? 'cancel'
}

/** Was die Rückfrage braucht: den Dialog des Systems und die offenen Fenster. */
export interface QuitQuestionHost {
  dialog: Pick<DialogHost, 'message'>
  windows: Pick<WindowRegistry, 'focusedPage' | 'pages' | 'environmentOf' | 'focusPage'>
  scopeOf: ScopeOf
}

/** Die Rückfrage mit ihren offenen Fragen; ein Zustand für die ganze App, im Zusammenbau gebaut (architecture/94). */
export function createQuitQuestion() {
  const questions = windowQuestions<QuitChoice>('cancel')

  /** `shells`: Shells, in denen ein Programm läuft (terminal/44); sie enden mit der App. */
  function askQuit(
    count: number,
    { dialog, windows, scopeOf }: QuitQuestionHost,
    shells = 0,
    work: readonly string[] = [],
    native = 0
  ): Promise<QuitChoice> {
    const question = questionText(count, shells, work, native)
    const page = questionPage(windows.focusedPage(), windows.pages(), (open) => windows.environmentOf(open) !== null)
    if (!page) return askNatively(question, dialog)
    windows.focusPage(page.pageId)
    return questions.ask(
      page,
      scopeOf,
      (requestId) => publish(page, appContract.quitQuestion, { requestId, ...question }),
      // Die Oberfläche antwortet nicht: Das System fragt.
      () => askNatively(question, dialog)
    )
  }

  /** Wer in einem Fenster fragt: die Hülle des Systems, die Bereiche und das Holen nach vorn. */
  type WindowHost = Pick<QuitQuestionHost, 'dialog' | 'scopeOf'> & { windows: Pick<WindowRegistry, 'focusPage'> }

  /**
   * Fragt in der Oberfläche von `page`; es kommt dafür nach vorn. Ist sie nicht bereit oder antwortet nicht, fragt
   * das System. Schließt das Fenster oder lädt es neu, solange die Frage offen ist: `false`. `true` nur nach `keep`.
   */
  async function askInWindow(
    page: WindowConnection,
    question: Omit<QuitQuestion, 'requestId'>,
    { dialog, windows, scopeOf }: WindowHost
  ): Promise<boolean> {
    if (!readyToAsk(page)) return (await askNatively(question, dialog, page.isClosed() ? null : page)) === 'keep'
    windows.focusPage(page.pageId)
    const choice = await questions.ask(
      page,
      scopeOf,
      (requestId) => publish(page, appContract.quitQuestion, { requestId, ...question }),
      () => askNatively(question, dialog, page)
    )
    return choice === 'keep'
  }

  /**
   * Vor dem Schließen eines Fensters mit Shells, in denen ein Programm läuft
   * (terminal/44), in seiner eigenen Oberfläche. Bleibt offen, außer nach „Schließen“.
   */
  const askCloseWindow = (page: WindowConnection, shells: number, host: WindowHost, native = 0): Promise<boolean> =>
    askInWindow(page, closeWindowText(shells, native), host)

  /**
   * Vor dem Abschalten der Erweiterung `name` mit laufender Arbeit (`work`, je Satz aus ihrem Katalog), im
   * schaltenden Fenster (erweiterungen/08). `true`: Sie darf aus, ihre Arbeit endet.
   */
  const askSwitchOff = (page: WindowConnection, name: string, work: readonly string[], host: WindowHost) =>
    askInWindow(page, switchOffText(name, work), host)

  return {
    askQuit,
    askCloseWindow,
    askSwitchOff,
    /** Nur das Fenster, das gefragt wurde, darf antworten. */
    quitAnswerReceived: questions.answer
  }
}

export type QuitQuestions = ReturnType<typeof createQuitQuestion>
