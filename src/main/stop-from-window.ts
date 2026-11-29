/** „Beenden“ aus einem Fenster: mit Rückfrage und Meldung. */
import { BrowserWindow, type MessageBoxOptions, type WebContents } from 'electron'
import { showMessage } from './message-box'
import { runningOf, stopRunning, type StopDependencies } from './stop'

/** Sessions, für die eine Rückfrage oder das Beenden noch läuft. */
const requested = new Set<string>()

/** Über dem Fenster, das gefragt hat, solange es offen ist. */
function showOver(contents: WebContents, options: MessageBoxOptions): Promise<number> {
  const window = contents.isDestroyed() ? null : BrowserWindow.fromWebContents(contents)
  return showMessage(window, options)
}

async function confirmed(contents: WebContents, title: string): Promise<boolean> {
  const response = await showOver(contents, {
    type: 'warning',
    message: `„${title}“ läuft noch. Beenden?`,
    detail: 'Die Unterhaltung bleibt erhalten und lässt sich fortsetzen.',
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
  contents: WebContents
): Promise<boolean> {
  if (requested.has(sessionId)) return false
  requested.add(sessionId)
  try {
    let running = await runningOf(deps, sessionId)
    // Rückfrage nur bei Status *läuft*.
    if (running?.status === 'running') {
      if (!(await confirmed(contents, title))) return false
      // Während der Rückfrage kann `/bg` ihr eine neue ID gegeben haben.
      running = await runningOf(deps, sessionId)
    }
    if (running) await stopRunning(deps, running.id)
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
