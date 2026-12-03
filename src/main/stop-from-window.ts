/** „Beenden“ aus einem Fenster: mit Rückfrage und Meldung. */
import { BrowserWindow, type MessageBoxOptions, type WebContents } from 'electron'
import type { StopPhase } from '../shared/session-progress'
import { showMessage } from './message-box'
import { timeOperation } from './performance'
import { runningOf, stopRunning, type StopDependencies } from './stop'
import { hasTerminalWork } from './terminals'

/** Sessions, für die eine Rückfrage oder das Beenden noch läuft. */
const requested = new Set<string>()

/** Über dem Fenster, das gefragt hat, solange es offen ist. */
function showOver(contents: WebContents, options: MessageBoxOptions): Promise<number> {
  const window = contents.isDestroyed() ? null : BrowserWindow.fromWebContents(contents)
  return showMessage(window, options)
}

async function confirmed(contents: WebContents, title: string, attached = false): Promise<boolean> {
  const canResume = 'Die Unterhaltung bleibt erhalten und lässt sich fortsetzen.'
  const response = await showOver(contents, {
    type: 'warning',
    message: attached ? `„${title}“ beenden?` : `„${title}“ läuft noch. Beenden?`,
    detail: attached ? `Die Terminalverbindung wird getrennt. ${canResume}` : canResume,
    buttons: ['Beenden', 'Abbrechen'],
    defaultId: 0,
    cancelId: 1
  })
  return response === 0
}

/** `true`: Die Session läuft nicht mehr. */
export async function stopFromWindow(
  deps: StopDependencies,
  sessionId: string,
  title: string,
  contents: WebContents,
  progress: (phase: StopPhase) => void
): Promise<boolean> {
  if (requested.has(sessionId)) return false
  requested.add(sessionId)
  try {
    const fresh = process.platform === 'win32'
    if (fresh && hasTerminalWork(sessionId)) {
      // Vor dem Trennen fragen: „Abbrechen“ lässt das Terminal offen. Ob die
      // Session beendet werden darf, entscheidet danach allein die frische Abfrage.
      progress('confirming')
      if (!(await confirmed(contents, title, true))) return false
      if (await stopRunning(deps, sessionId, progress)) return true
      // Ist die bisherige ID verschwunden, kann /bg sie weitergeführt haben.
      const continuation = await deps.continuationOf(sessionId)
      if (continuation && continuation !== sessionId) {
        progress('checking')
        const running = await timeOperation('sessions:stop.lookup', () => runningOf(deps, continuation, true))
        if (running) await stopRunning(deps, running.id, progress, running)
      }
      return true
    }
    let running = await timeOperation('sessions:stop.lookup', () => runningOf(deps, sessionId, fresh))
    // Rückfrage nur bei Status *läuft*.
    if (running?.status === 'running') {
      progress('confirming')
      if (!(await confirmed(contents, title))) return false
      // Während der Rückfrage kann `/bg` ihr eine neue ID gegeben haben.
      progress('checking')
      running = await timeOperation('sessions:stop.lookup', () => runningOf(deps, sessionId, fresh))
    }
    if (running) await stopRunning(deps, running.id, progress, fresh ? running : undefined)
    // Sie war schon beendet. Das Fenster hatte noch den alten Stand.
    else deps.schedulePush()
    return true
  } catch (error) {
    await showOver(contents, {
      type: 'error',
      message: `„${title}“ ließ sich nicht beenden.`,
      detail: error instanceof Error ? error.message : String(error)
    })
    return false
  } finally {
    requested.delete(sessionId)
  }
}
