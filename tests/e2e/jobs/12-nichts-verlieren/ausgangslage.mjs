// Ausgangslage für Job 12 „Nichts verlieren“ (job.md): Nordlicht und dazu je Journey Dateien mit
// ungespeicherten Änderungen, eine zweite Umgebung oder Sessions im Hintergrund. `afterEach` stellt
// `agents.json` wieder her und löscht, was die Journey angelegt hat, auch nach einem Abbruch.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, inPage, keys, test, waitUntil } from '../../support/harness.mjs'
import { project, sidebarTab } from '../../support/shared.mjs'
import { restoreAgents, runInBackground as runSessions } from '../../support/start-state.mjs'

export { attachRunning, attachStarted } from '../../support/start-state.mjs'

const transcriptFolder = join(e2eRoot, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))

export const fileRow = (name) => byRole('treeitem', name)
export const editor = () => byRole('textbox', 'Text der Datei')
export const unsavedMark = () => byRole('img', 'Ungespeicherte Änderungen')
/** Die Rückfrage zu ungespeicherten Änderungen im Fenster. */
export const unsavedQuestion = (name) => byRole('dialog', `„${name}“ hat ungespeicherte Änderungen.`)
/** Die Seitenleiste zeigt, was zuletzt gewählt war; der Explorer steht im Bereich Dateien des Ribbons. */
export const showFiles = () => sidebarTab('explorer').click()
const inProject = (name) => join(project, name)
export const read = (name) => readFile(inProject(name), 'utf8')

/** Setzt die Schreibmarke ans Ende des Textes und tippt. */
export async function typeAtEnd(text) {
  await editor().evaluate((field) => {
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  })
  await keys(text)
}

/**
 * Hängt die Hooks des Jobs an den umgebenden `describe` und gibt zurück, womit eine Journey ihre
 * Ausgangslage anlegt. Alles davon räumt `afterEach` auf.
 */
export function useStartState() {
  /** Pfade, die `afterEach` löscht (Dateien, Ordner, Transkripte, Mitschriften). */
  const created = new Set()

  test.afterEach(async () => {
    await restoreAgents()
    await Promise.all([...created].map((path) => rm(path, { recursive: true, force: true })))
    created.clear()
  })

  /** Legt `name` mit `content` in der Umgebung an. */
  async function make(name, content) {
    created.add(inProject(name))
    await writeFile(inProject(name), content)
  }

  /** Räumt weg, was die App selbst unter `name` in der Umgebung anlegt. */
  const cleanUp = (name) => void created.add(inProject(name))

  /** Legt einen leeren Ordner neben Nordlicht an, als zweite Umgebung. */
  async function makeFolder(name) {
    const folder = join(e2eRoot, name)
    created.add(folder)
    await mkdir(folder, { recursive: true })
    return folder
  }

  /**
   * Sessions laufen im Hintergrund (`agents.json`); vor `openProject()` aufrufen. Mit `title`
   * bekommt die Session ein Transkript mit diesem Namen, wie Claude Code es schreibt.
   */
  async function runInBackground(...running) {
    for (const { sessionId, attachId, title } of running) {
      created.add(join(e2eRoot, `eingabe-${attachId}`))
      if (title) await writeTranscript(sessionId, title)
    }
    // Eine Session der Vorlage mit derselben ID läuft für diese Journey anders: Ihr Eintrag weicht.
    await runSessions(...running.map(({ sessionId, attachId, status }) => ({ sessionId, attachId, status })))
  }

  async function writeTranscript(sessionId, title) {
    const transcript = join(transcriptFolder, `${sessionId}.jsonl`)
    created.add(transcript)
    const origin = { sessionId, cwd: project, timestamp: new Date().toISOString() }
    const lines = [
      { ...origin, type: 'user', message: { role: 'user', content: 'Probe' } },
      {
        ...origin,
        type: 'assistant',
        message: { role: 'assistant', model: 'claude-sonnet-5-5', content: [{ type: 'text', text: 'Erledigt.' }] }
      },
      { type: 'custom-title', sessionId, customTitle: title }
    ]
    await writeFile(transcript, lines.map((line) => JSON.stringify(line)).join('\n') + '\n')
  }

  /** Eine Mitschrift, die erst eine spätere Session anlegt (etwa nach „Fortsetzen“), räumt `afterEach` mit auf. */
  const forget = (attachId) => created.add(join(e2eRoot, `eingabe-${attachId}`))

  return { make, cleanUp, makeFolder, runInBackground, forget }
}

/**
 * Der Hauptprozess liest `agents.json` nur alle 2 s; erst wenn er die Session laufen sieht, fragt
 * „Minimap beenden“ nach ihr. Hängt sich das Fenster selbst an, heißt ihr Ort `app`
 * (stores/terminals.ts, syncWithSessions); für die Rückfrage zählt beides (shared/session.ts).
 */
export const mainSeesRunning = (sessionId) =>
  waitUntil(
    () =>
      inPage(
        async (id) =>
          (await window.minimap.sessions.list()).sessions.some(
            (session) =>
              session.id === id &&
              session.status === 'running' &&
              (session.location === 'background' || session.location === 'app')
          ),
        sessionId
      ),
    { timeoutMsg: 'Der Hauptprozess sieht die Session nicht im Hintergrund laufen.' }
  )

/** Zwei lokale Entwürfe und die hier getestete Rangfolge im sonst leeren PR-Bestand. */
export function usePullRequestRecords() {
  const folder = join(project, '.minimap', 'pull-requests')
  const state = join(e2eRoot, 'profile', 'extension-data', 'pull-requests', 'data.json')
  const records = ['csv', 'preview']
  test.afterEach(async () => {
    for (const id of records) await rm(join(folder, id + '.md'), { force: true })
    await rm(state, { force: true })
  })
  return async () => {
    await mkdir(folder, { recursive: true })
    for (const id of records) {
      const title = id === 'csv' ? 'CSV-Export' : 'Exportvorschau'
      await writeFile(
        join(folder, id + '.md'),
        `---\nschema_version: 2\nid: ${id}\ntitle: ${title}\nstage: design\nbranch: feature/${id}\nbase: main\n---\n\n# ${title}\n`
      )
    }
  }
}
