// Job 09 „Agenten koordinieren“, Use Case 8 (job.md). Nachgebaut sind nur der Agent und Claude Code: Der Verlauf des
// Autopiloten (`autopilot-runs.json`) kennt den Lauf, die Journey schreibt für den Agenten die Zeile `**Frage:**` ins
// Ticket, und die Ersatz-CLI schreibt den Aufruf `claude --bg --resume` nach `inbox-autopilot-argv.json`
// (`fakeAutopilotPrint` in tests/fakes/). Wächter, Veröffentlichung, Speicher und Koordinator sind die der App. Im
// zweiten Fall zeigt das Raster die Session, und die App hängt sich mit `claude attach` an sie, wie im Alltag; im ersten
// hält ein Archiveintrag sie aus dem Raster, damit sich kein Terminal an sie hängt.
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { registerAutopilotRun, removeAutopilotRun } from '../../support/autopilot-session.mjs'
import { host } from '../../support/driver.mjs'
import { folderKey } from '../../support/folders.mjs'
import { byRole, e2eRoot, expect, inPage, page, restartApp, test, waitUntil } from '../../support/harness.mjs'
import { publish } from '../../support/inbox-fixture.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, showStartPage, startTitle, expectWindows } from '../../support/shared.mjs'
import { agentsFile, conversation, useStartState } from './ausgangslage.mjs'

const sessionId = '13a70caf-0000-4000-8000-000000000415'
const attachId = sessionId.slice(0, 8)
const feature = join(project, '.scratch', 'e2e-autopilot-question')
const ticket = '.scratch/e2e-autopilot-question/issues/13-freigabe.md'
const title = 'Freigabe klären'
const answer = 'Ja.\nBitte mit dem nächsten Schritt fortfahren.'
const callFile = join(e2eRoot, 'inbox-autopilot-argv.json')
const archive = join(e2eRoot, 'desktop-sessions', 'demo-account', 'demo-project')
const record = join(archive, 'local_' + sessionId + '.json')
const transcriptFile = join(e2eRoot, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), sessionId + '.jsonl')
const jobFile = join(e2eRoot, 'claude', 'jobs', attachId, 'state.json')
/** Je Start von `claude attach` eine Zeile (terminal-fixture.cjs). */
const attachInput = join(e2eRoot, 'eingabe-' + attachId)
const attachStarts = async () =>
  (await readFile(attachInput + '.starts', 'utf8').catch(() => '')).split('\n').filter(Boolean).length
const ticketText = (comments) =>
  `---\nstage: build\n---\n# 13: ${title}\n\n**Status:** ready-for-agent\n\n## Comments\n${comments}`

const dialog = () => byRole('dialog', 'Autopilot')
const waitingRow = () =>
  byRole('region', /^In Arbeit/, dialog())
    .getByRole('listitem')
    .filter({ hasText: title })
const attention = () => byRole('button', new RegExp(title), byRole('region', 'Was dich braucht'))
const answerField = () => conversation(title).getByRole('textbox', { name: 'Anmerkung' })
const orchestrator = () =>
  inPage(async (id) => (await window.minimap.sessions.list()).sessions.find((session) => session.id === id), sessionId)
/** Eine Datei der App-Daten; die Läufe stehen je Ordner darin. */
const appFile = async (name) => join(await host.paths.userData(), name)
const agents = async () => JSON.parse(await readFile(agentsFile, 'utf8'))
const storedPhase = async () => {
  const text = await readFile(await appFile('autopilot-questions.json'), 'utf8').catch(() => '{}')
  return JSON.parse(text)[folderKey(await realpath(project))]?.at(-1)?.phase
}

/** Der Orchestrator als Session mit Transkript, `archived` außerhalb des Rasters, die im Hintergrund an seinem Ticket arbeitet. */
async function workingOrchestrator(cwd, archived) {
  if (archived)
    await publish(
      archive,
      'local_' + sessionId + '.json',
      JSON.stringify({ cliSessionId: sessionId, isArchived: true })
    )
  await mkdir(join(transcriptFile, '..'), { recursive: true })
  const message = { role: 'user', content: 'Orchestrator für das Ticket.' }
  const line = { sessionId, cwd, timestamp: new Date().toISOString(), type: 'user', message }
  await writeFile(transcriptFile, JSON.stringify(line) + '\n')
  const entry = { id: attachId, sessionId, cwd, kind: 'background', status: 'busy', state: 'working' }
  await writeFile(agentsFile, JSON.stringify([...(await agents()), { ...entry, startedAt: Date.now() - 15_000 }]))
}

/** Der Lauf im Verlauf des Autopiloten, wie ihn ein früherer Start hinterließ. */
async function knownRun(runsFile, cwd) {
  const run = { ticket, title, sessionId, worktree: cwd, start: Date.now() - 20_000, result: 'running' }
  await registerAutopilotRun(runsFile, cwd, run, attachId)
  await writeFile(runsFile, JSON.stringify({ [folderKey(cwd)]: [run] }))
}

/**
 * Der Agent schreibt die Zeile und beendet seinen Zug; so hinterlegt Claude Code danach die Session. `state`: Claude
 * stuft den letzten Zug als `done` oder, bei offener Frage, als `blocked` ein (agent-inbox/62).
 */
async function askInTicket(cwd, state) {
  await mkdir(join(jobFile, '..'), { recursive: true })
  // Claude schreibt den Datensatz schon beim Start; Minimap liest ihn, bevor es die Session anhält.
  // Wie der Autopilot startet (fixtures/cli-aufrufe/claude-autopilot/start-server.json); das Modell ergänzt Claude.
  const mcpFile = join(e2eRoot, 'interactions-mcp', 'session.json')
  const respawnFlags = ['--permission-mode=acceptEdits', `--mcp-config=${mcpFile}`, '--model', 'haiku']
  await writeFile(
    jobFile,
    JSON.stringify({ backend: 'daemon', cwd, sessionId, state: state === 'done' ? state : 'stopped', respawnFlags })
  )
  await writeFile(join(project, ticket), ticketText('\n**Frage:** Darf ich weitermachen?\n\nDer Rest steht im Code.\n'))
  const done = (entry) => ({ ...entry, status: 'idle', state })
  await writeFile(
    agentsFile,
    JSON.stringify((await agents()).map((entry) => (entry.sessionId === sessionId ? done(entry) : entry)))
  )
}

nordlicht(({ restartAndOpenProject, start }) => {
  test.describe('Agenten koordinieren › Dem Autopilot antworten', () => {
    const state = useStartState()

    // Nach den Anbieterdateien auch den dauerhaften Startbeleg entfernen. Sonst versucht
    // das nächste Raster, sich an eine Session ohne Anbieter anzuhängen.
    test.afterEach(async () => {
      const file = await appFile('autopilot-runs.json')
      const cwd = await realpath(project)
      await restartApp({ whileClosed: () => removeAutopilotRun(file, cwd, sessionId) })
      start.window = page()
    })

    /** Der Weg von der Frage im Ticket bis zur fortgesetzten Session; `archived`: ohne Terminal der App. */
    async function answerRun({ archived }) {
      const cwd = await realpath(project)

      await test.step('Minimap neu starten und Nordlicht öffnen: Der Orchestrator arbeitet an seinem Ticket', async () => {
        state.extra.push(transcriptFile, callFile, jobFile, feature, record)
        state.extra.push(attachInput, attachInput + '.starts')
        const runsFile = await appFile('autopilot-runs.json')
        state.extra.push(runsFile, await appFile('autopilot-questions.json'))
        // Erst wenn die App zu ist: Die laufende kennt die Session noch nicht und schlösse den Lauf als hängengeblieben ab.
        await restartAndOpenProject({
          whileClosed: async () => {
            await mkdir(join(project, ticket, '..'), { recursive: true })
            await writeFile(join(project, ticket), ticketText(''))
            await workingOrchestrator(cwd, archived)
            await knownRun(runsFile, cwd)
          }
        })
        await waitUntil(async () => (await orchestrator())?.status === 'running')
        if (!archived) await expect.poll(attachStarts).toBe(1)
      })

      await test.step('„Autopilot aus“: Das Ticket steht unter „In Arbeit“', async () => {
        await byRole('button', 'Autopilot aus').click()
        await expect(waitingRow()).toContainText('läuft')
      })

      await test.step('Der Orchestrator schreibt seine Frage ins Ticket und endet: Das Ticket wartet', async () => {
        await askInTicket(cwd, archived ? 'blocked' : 'done')
        await expect(waitingRow()).toContainText('wartet auf Entscheidung', { timeout: 20_000 })
        // Ein Terminal der App bleibt bis zur Antwort: Der Lauf hält die Session noch nicht an.
        await expect.poll(storedPhase, { timeout: 20_000 }).toBe(archived ? 'waiting' : 'active')
      })

      await test.step('„Schließen“: Die Frage steht unter „Was dich braucht“', async () => {
        await byRole('button', 'Schließen', dialog()).click()
        await expect(attention()).toHaveCount(1)
      })

      await test.step('„Autopilot aus“, „Zur Frage“: Die Inbox zeigt sie', async () => {
        await byRole('button', 'Autopilot aus').click()
        await byRole('button', 'Zur Frage', waitingRow()).click()
        await expect(conversation(title)).toContainText('Darf ich weitermachen?')
      })

      await test.step('Antwort schreiben', async () => {
        if (!archived) expect(await storedPhase()).toBe('active')
        await answerField().fill(answer)
        await expect(answerField()).toHaveValue(answer)
      })

      await test.step('„Antworten“: claude --bg --resume bekommt genau die Antwort', async () => {
        await byRole('button', 'Antworten', conversation(title)).click()
        await expect
          .poll(async () => JSON.parse(await readFile(callFile, 'utf8').catch(() => 'null')), { timeout: 20_000 })
          .toEqual(['--bg', '--resume', sessionId, '--', answer])
      })

      await test.step('Die Session arbeitet wieder (agents.json)', async () => {
        expect((await agents()).find((entry) => entry.sessionId === sessionId)?.status).toBe('busy')
      })

      if (archived) return
      await test.step('Das Raster hängt das Terminal wieder an die fortgesetzte Session (attach)', async () => {
        await expect.poll(attachStarts, { timeout: 20_000 }).toBe(2)
      })
      // Erst das aktive Attach lösen, dann darf useStartState den Testanbieter zurücksetzen.
      start.window = await showStartPage()
      await host.window.closeAllExcept(startTitle)
      await expectWindows(startTitle)
    }

    test('Die Antwort aus der Inbox setzt den angehaltenen Autopilot-Lauf mit genau diesem Text fort', () =>
      answerRun({ archived: true }))

    test('Zeigt das Raster den Autopilot-Lauf, trennt erst die Antwort sein Terminal und setzt ihn fort', () =>
      answerRun({ archived: false }))
  })
})
