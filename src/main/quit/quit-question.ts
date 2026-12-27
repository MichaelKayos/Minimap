/**
 * Die Rückfrage beim Beenden der App, wenn Sessions laufen (app-rahmen/27). Sie
 * erscheint in der Oberfläche eines Fensters wie die übrigen Rückfragen der App.
 * Nur ohne ein Fenster mit bereiter Oberfläche fragt die App mit einer Meldung
 * des Systems (ADR 0011).
 */
import { app as appContract, type QuitChoice, type QuitQuestion } from '../../shared/contract/app'
import { messages } from '../../shared/i18n/current'
import type { QuitSandbox, QuitSandboxAnswer } from '../../shared/sandbox/quitting'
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

/** Was beim Beenden endet oder ansteht. */
interface QuitReasons {
  /** Alle laufenden Sessions. */
  running: number
  /** Die, über die keine Zeile einer Sandbox entscheidet. */
  outside: number
  /** Shells, in denen ein Programm läuft (terminal/44). */
  shells: number
  work: readonly string[]
  native: number
  sandboxes: QuitSandbox[]
}

/** `sandboxes` fehlt, wenn das System fragte oder niemand: Dann stimmte der Nutzer zu keiner Sandbox etwas zu. */
export interface QuitReply {
  choice: QuitChoice
  sandboxes?: QuitSandboxAnswer[]
}

/** Die Texte ohne die Zeilen der Sandboxes; allein ihretwegen fragt der Titel nur nach dem Beenden (sandbox-projekt/09). */
function sandboxText({ shells, work, native }: QuitReasons, count: number): Omit<QuitQuestion, 'requestId'> {
  if (count || shells || work.length || native) return questionText(count, shells, work, native)
  return {
    message: messages().dialogs.shells.quitButton + '?',
    keep: messages().sandbox.quit.button,
    cancel: messages().dialogs.quit.cancel,
    focusCancel: true
  }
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
  const questions = windowQuestions<QuitReply>({ choice: 'cancel' })

  /** Fragt im passenden Fenster `inWindow`; ohne bereites oder ohne Antwort `natively`. */
  function askSomewhere(
    { windows, scopeOf }: QuitQuestionHost,
    inWindow: Omit<QuitQuestion, 'requestId'>,
    natively: (page: WindowConnection | undefined) => Promise<QuitReply>
  ): Promise<QuitReply> {
    const page = questionPage(windows.focusedPage(), windows.pages(), (open) => windows.environmentOf(open) !== null)
    if (!page) return natively(page)
    windows.focusPage(page.pageId)
    return questions.ask(
      page,
      scopeOf,
      (requestId) => publish(page, appContract.quitQuestion, { requestId, ...inWindow }),
      // Die Oberfläche antwortet nicht: Das System fragt.
      () => natively(page)
    )
  }

  /**
   * Eine Rückfrage für alles, was mit der App endet, dazu die Zeilen der Sandboxes (sandbox-projekt/09). Das System
   * kann keine Zeilen zeigen: Es fragt nach allen Sessions und ohne bereites Fenster nicht allein wegen einer Sandbox.
   */
  function askQuit(reasons: QuitReasons, host: QuitQuestionHost): Promise<QuitReply> {
    const { running, outside, shells, work, native, sandboxes } = reasons
    const rows = sandboxes.length > 0
    const question = rows
      ? { ...sandboxText(reasons, outside), focusCancel: true, sandboxes }
      : questionText(running, shells, work, native)
    return askSomewhere(host, question, async (page) => {
      if (!page && !running && !shells && !work.length && !native) return { choice: 'keep' }
      return { choice: await askNatively(sandboxText(reasons, running), host.dialog) }
    })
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
    const { choice } = await questions.ask(
      page,
      scopeOf,
      (requestId) => publish(page, appContract.quitQuestion, { requestId, ...question }),
      async () => ({ choice: await askNatively(question, dialog, page) })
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
    quitAnswerReceived: (
      requestId: number,
      choice: QuitChoice,
      from: Pick<WindowConnection, 'id'>,
      sandboxes: QuitSandboxAnswer[] = []
    ): void => questions.answer(requestId, { choice, sandboxes }, from),
    /** Die Frage steht im Fenster; das System fragt nicht mehr daneben. */
    quitQuestionShown: questions.acknowledged
  }
}

export type QuitQuestions = ReturnType<typeof createQuitQuestion>
