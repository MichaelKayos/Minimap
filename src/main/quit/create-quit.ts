/**
 * Das Beenden als ein Objekt: Rückfragen, Beenden aus einem Fenster und die Rückfrage beim Beenden der App.
 * Was sie sich merken (offene Fragen, Sessions im Beenden), gehört zu diesem Objekt; der Zusammenbau baut es einmal
 * und reicht es weiter (architecture/94).
 */
import type { Leave } from '../windows'
import { mayQuit, quitPages, type QuitDependencies } from './quit'
import { createQuitQuestion } from './quit-question'
import { createStopFromWindow } from './stop-from-window'
import { createStopQuestion } from './stop-question'

export function createQuit(leave: QuitDependencies['leave'] & Pick<Leave, 'hasProtectedPage'>) {
  const quitQuestion = createQuitQuestion()
  const stopQuestion = createStopQuestion()
  return {
    pages: (windows: Parameters<typeof quitPages>[0]) => quitPages(windows, leave),
    hasProtectedPage: leave.hasProtectedPage,
    /** `true`: Die App darf sich beenden. */
    mayQuit: (deps: Omit<QuitDependencies, 'leave' | 'quitQuestion'>): Promise<boolean> =>
      mayQuit({ ...deps, leave, quitQuestion }),
    /** Vor dem Schließen eines Fensters mit Shells, in denen ein Programm läuft (terminal/44). */
    askCloseWindow: quitQuestion.askCloseWindow,
    /** Vor dem Abschalten einer Erweiterung mit laufender Arbeit (erweiterungen/08). */
    askSwitchOff: quitQuestion.askSwitchOff,
    askStop: stopQuestion.askStop,
    stopFromWindow: createStopFromWindow(stopQuestion),
    quitAnswerReceived: quitQuestion.quitAnswerReceived,
    quitQuestionShown: quitQuestion.quitQuestionShown,
    stopAnswerReceived: stopQuestion.stopAnswerReceived
  }
}

export type Quit = ReturnType<typeof createQuit>
