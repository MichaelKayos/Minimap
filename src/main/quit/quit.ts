/**
 * Die Rückfrage beim Beenden der App, der erste Schritt im Ablauf
 * `app/quit-flow.ts`; dort liegt auch der Zustand. Gezählt werden die
 * Sessions mit Status *läuft* im Raster der offenen Umgebungs-Fenster. Nur
 * diese beendet „3 laufende beenden“. Dazu die Shells, in denen ein Programm
 * läuft: Sie enden mit der App, die Rückfrage nennt sie im Titel (terminal/44). Alles andere läuft im Hintergrund weiter (F-3). Gefragt
 * wird in einem Fenster (app-rahmen/27, siehe quit-question.ts).
 */
import type { SessionId } from '../../shared/brands'
import { failureOf, type Failure } from '../../shared/failure'
import { runsInBackground, type Session } from '../../shared/session'
import { sessionTitle } from '../../shared/session-title'
import type { Leave } from '../windows'
import type { QuitQuestionHost, QuitQuestions } from './quit-question'
import { messages } from '../../shared/i18n/current'
import { runningOf, stopRunning, type StopDependencies } from './stop'
import type { Logger } from '../ports/logger'
import type { WindowRegistry } from '../ports/window-registry'

export type QuitDependencies = StopDependencies &
  QuitQuestionHost & {
    /** Die Rückfragen, mit ihrem Zustand aus dem Zusammenbau. */
    leave: Pick<Leave, 'askToLeave' | 'stillAllowed'>
    quitQuestion: Pick<QuitQuestions, 'askQuit'>
    /** Die Sessions aller offenen Umgebungs-Fenster. */
    openSessions(): Promise<Session[]>
    /** Wie viele Shells aller Fenster gerade ein Programm laufen lassen (terminal/44); sie enden mit der App. */
    runningShells(): Promise<number>
    runningNative?(): number
    /** Je Erweiterung mit laufender Arbeit ihr Satz, was mit der App endet (erweiterungen/08). */
    runningWork?(): readonly string[]
    windows: QuitQuestionHost['windows'] & Pick<WindowRegistry, 'environmentPages' | 'setProgress'>
    log: Pick<Logger, 'error'>
  }

/** Nur was im Raster steht und im Hintergrund läuft, oder als direktes App-Terminal offen ist. */
function countsForQuit(
  { id, archived, status, location }: Session,
  isDirect: (sessionId: SessionId) => boolean
): boolean {
  if (archived) return false
  if (isDirect(id) && location === 'app') return status !== 'ended'
  return status === 'running' && runsInBackground(location)
}

/** Nach der ID, auch wenn zwei Fenster dieselbe Session zeigen. */
async function runningSessions(deps: QuitDependencies): Promise<Session[]> {
  const isDirect = (sessionId: SessionId): boolean => deps.terminals.isDirectTerminal?.(sessionId) ?? false
  const counted = (await deps.openSessions()).filter((session) => countsForQuit(session, isDirect))
  return [...new Map(counted.map((session) => [session.id, session])).values()]
}

/**
 * Fortschritt, solange Sessions enden: in der Taskleiste (unter macOS im Dock)
 * und im Titel jedes Fensters. Gibt zurück, was ihn wieder entfernt.
 */
function showProgress(windows: QuitDependencies['windows'], text: string): () => void {
  const pages = windows.pages()
  for (const page of pages) windows.setProgress(page.pageId, text)
  return () => {
    // Mit dem Titel von jetzt: Die Zahl „braucht dich“ kann inzwischen gewechselt haben.
    for (const page of pages) windows.setProgress(page.pageId, undefined)
  }
}

/**
 * Beendet alle zugleich. Scheitert eines, kommen die anderen trotzdem dran.
 * `false`: Mindestens eines ging nicht, und die Meldung dazu ist bestätigt.
 */
async function stopAll(deps: QuitDependencies, sessions: Session[]): Promise<boolean> {
  const failures: string[] = []
  const done = showProgress(deps.windows, messages().dialogs.quit.stopping(sessions.length))
  await Promise.all(
    sessions.map(async (session) => {
      const failed = (failure: Failure): void => {
        const title = sessionTitle(session, messages().environment.common.untitled)
        failures.push(messages().dialogs.quit.stopFailedItem(title, failure.message))
      }
      try {
        if (deps.terminals.isDirectTerminal?.(session.id)) {
          const result = await stopRunning(deps, session.id)
          if (!result.ok) failed(result.failure)
          return
        }
        const running = await runningOf(deps, session.id)
        const result = running && (await stopRunning(deps, running.id))
        if (result && !result.ok) failed(result.failure)
      } catch (error) {
        // Was nicht vorkommen darf, etwa eine gescheiterte Abfrage der Liste.
        failed(failureOf(error))
      }
    })
  ).finally(done)
  if (!failures.length) return true
  await deps.dialog.message(deps.windows.focusedPage(), {
    kind: 'error',
    message: messages().dialogs.quit.stopFailed(failures.length),
    detail: `${messages().dialogs.quit.staysOpen}\n\n${failures.join('\n\n')}`
  })
  return false
}

/**
 * Jedes Fenster mit ungespeicherten Änderungen fragt selbst nach, eines nach
 * dem anderen. Bricht der Nutzer in einem ab, bleibt die App offen.
 */
async function noUnsavedChanges(
  { dialog, windows, scopeOf, leave }: QuitDependencies,
  transition: symbol
): Promise<boolean> {
  for (const { page } of windows.environmentPages()) {
    if (!(await leave.askToLeave(page, dialog, scopeOf, transition))) return false
  }
  return true
}

/** `true`: Die App darf sich beenden. `false`: Sie bleibt offen. */
export async function mayQuit(deps: QuitDependencies): Promise<boolean> {
  // Zuerst die Dateien: Ein „Abbrechen“ dort lässt auch die Sessions in Ruhe.
  const transition = Symbol()
  if (!(await noUnsavedChanges(deps, transition))) return false
  const valid = () => deps.windows.environmentPages().every(({ page }) => deps.leave.stillAllowed(page, transition))
  return (await finishQuit(deps, valid)) && valid()
}

async function finishQuit(deps: QuitDependencies, valid: () => boolean): Promise<boolean> {
  // Sonst endete die App vielleicht vor einem schon verlangten `claude stop`.
  // Scheitert es, bleibt sie offen; die Meldung kommt vom Fenster.
  if (!(await deps.terminals.stopsSucceeded())) return false
  // Ohne Stand keine Rückfrage: Mit der App endet keine Session von selbst.
  const [running, shells] = await Promise.all([
    runningSessions(deps).catch((error: unknown) => {
      deps.log.error('Laufende Sessions vor dem Beenden lesen', error)
      return []
    }),
    // Ohne Stand der Shells nennt die Rückfrage keine; sie selbst begrenzt das Warten.
    deps.runningShells().catch((error: unknown) => {
      deps.log.error('Laufende Programme in Terminals vor dem Beenden lesen', error)
      return 0
    })
  ])
  const work = deps.runningWork?.() ?? []
  const native = deps.runningNative?.() ?? 0
  if (!running.length && !shells && !work.length && !native) return true
  const choice = await (native
    ? deps.quitQuestion.askQuit(running.length, deps, shells, work, native)
    : work.length
      ? deps.quitQuestion.askQuit(running.length, deps, shells, work)
      : deps.quitQuestion.askQuit(running.length, deps, shells))
  if (choice === 'stop') return valid() && stopAll(deps, running)
  return choice === 'keep'
}
