/**
 * Die Rückfrage beim Beenden der App. Gezählt werden die Sessions mit Status
 * *läuft* im Raster der offenen Umgebungs-Fenster. Nur diese beendet „Alle
 * beenden“. Alles andere läuft im Hintergrund weiter.
 */
import { app, BrowserWindow } from 'electron'
import { runsInBackground, type Session } from '../shared/session'
import { askToLeave } from './leave'
import { showMessage } from './message-box'
import { runningOf, stopRunning, stopsSucceeded, type StopDependencies } from './stop'
import { allowClosing, environmentWindowContents } from './windows'

export type QuitDependencies = StopDependencies & {
  /** Die Sessions aller offenen Umgebungs-Fenster. */
  openSessions(): Promise<Session[]>
}

/** Nur was im Raster steht und im Hintergrund läuft, ob angehängt oder nicht. */
function countsForQuit({ archived, status, location }: Session): boolean {
  return !archived && status === 'running' && runsInBackground(location)
}

/** Nach der ID, auch wenn zwei Fenster dieselbe Session zeigen. */
async function runningSessions(deps: QuitDependencies): Promise<Session[]> {
  const counted = (await deps.openSessions()).filter(countsForQuit)
  return [...new Map(counted.map((session) => [session.id, session])).values()]
}

type Choice = 'keep' | 'stop' | 'cancel'

async function ask(count: number): Promise<Choice> {
  const choices: Choice[] = ['keep', 'stop', 'cancel']
  const response = await showMessage(BrowserWindow.getFocusedWindow(), {
    type: 'question',
    message:
      count === 1
        ? '1 Session läuft weiter im Hintergrund.'
        : `${count} Sessions laufen weiter im Hintergrund.`,
    buttons: ['Weiterlaufen lassen', 'Alle beenden', 'Abbrechen'],
    defaultId: 0,
    cancelId: 2
  })
  return choices[response] ?? 'cancel'
}

/**
 * Beendet alle zugleich. Scheitert eines, kommen die anderen trotzdem dran.
 * `false`: Mindestens eines ging nicht, und die Meldung dazu ist bestätigt.
 */
async function stopAll(deps: QuitDependencies, sessions: Session[]): Promise<boolean> {
  const failures: string[] = []
  await Promise.all(
    sessions.map(async ({ id, title }) => {
      try {
        const running = await runningOf(deps, id)
        if (running) await stopRunning(deps, running.id)
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        failures.push(`„${title ?? '–'}“: ${reason}`)
      }
    })
  )
  if (!failures.length) return true
  await showMessage(BrowserWindow.getFocusedWindow(), {
    type: 'error',
    message:
      failures.length === 1
        ? '1 Session ließ sich nicht beenden.'
        : `${failures.length} Sessions ließen sich nicht beenden.`,
    detail: `Minimap bleibt offen.\n\n${failures.join('\n\n')}`
  })
  return false
}

/**
 * Jedes Fenster mit ungespeicherten Änderungen fragt selbst nach, eines nach
 * dem anderen. Bricht der Nutzer in einem ab, bleibt die App offen.
 */
async function noUnsavedChanges(): Promise<boolean> {
  for (const { contents } of environmentWindowContents()) {
    if (!(await askToLeave(contents))) return false
  }
  return true
}

/** `true`: Die App darf sich beenden. */
async function mayQuit(deps: QuitDependencies): Promise<boolean> {
  // Zuerst die Dateien: Ein „Abbrechen“ dort lässt auch die Sessions in Ruhe.
  if (!(await noUnsavedChanges())) return false
  // Sonst endete die App vielleicht vor einem schon verlangten `claude stop`.
  // Scheitert es, bleibt sie offen; die Meldung kommt vom Fenster.
  if (!(await stopsSucceeded())) return false
  // Ohne Stand keine Rückfrage: Mit der App endet keine Session von selbst.
  const running = await runningSessions(deps).catch((error: unknown) => {
    console.error('Laufende Sessions vor dem Beenden lesen:', error)
    return []
  })
  if (!running.length) return true
  const choice = await ask(running.length)
  if (choice === 'stop') return stopAll(deps, running)
  return choice === 'keep'
}

/** Prüft jedes Beenden der App, etwa mit Cmd+Q, und fragt dann vielleicht nach. */
export function askBeforeQuit(deps: QuitDependencies): void {
  let allowed = false
  let asking = false
  app.on('before-quit', (event) => {
    if (allowed) return
    // Electron wartet nicht. Die App beendet sich danach selbst noch einmal.
    event.preventDefault()
    if (asking) return
    asking = true
    void mayQuit(deps)
      .then((quit) => {
        if (!quit) return
        allowed = true
        allowClosing()
        app.quit()
      })
      .catch((error: unknown) => console.error('App beenden:', error))
      .finally(() => (asking = false))
  })
}
