// Job 09 „Agenten koordinieren“, Use Case 8 (job.md). Der Autopilot-Lauf und seine Session sind
// nachgebaut: `inbox-autopilot-run.json` im Testprofil ist der Lauf, den der Autopilot kennt, und die
// Ersatz-CLI schreibt den Aufruf `claude --bg --resume` nach `inbox-autopilot-argv.json`
// (`fakeAutopilotPrint` in tests/fakes/). Ein Archiveintrag hält die Session aus dem Raster, damit der
// Autopilot den freien Hintergrundzugang bekommt.
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, find, inPage, test, waitUntil } from '../../support/harness.mjs'
import { publish, snapshot } from '../../support/inbox-fixture.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { backToGrid, project } from '../../support/shared.mjs'
import { agentsFile, useStartState, chatRoot, openInbox } from './ausgangslage.mjs'

const sessionId = '13a70caf-0000-4000-8000-000000000415'
const attachId = sessionId.slice(0, 8)
const threadId = '00000000-0000-4000-8000-000000000413'
const questionId = '00000000-0000-4000-8000-000000000414'
const actor = 'agent:orchestrator'
const ticketFolder = join(project, '.scratch', 'e2e-autopilot-question')
const ticket = '.scratch/e2e-autopilot-question/13-test.md'
const title = 'Autopilot fragt nach dem nächsten Schritt'
const answer = 'Ja.\nBitte mit dem nächsten Schritt fortfahren.'
const runFile = join(e2eRoot, 'inbox-autopilot-run.json')
const callFile = join(e2eRoot, 'inbox-autopilot-argv.json')
const archive = join(e2eRoot, 'desktop-sessions', 'demo-account', 'demo-project')
const record = join(archive, 'local_' + sessionId + '.json')
const transcriptFile = join(e2eRoot, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), sessionId + '.jsonl')
const jobFile = join(e2eRoot, 'claude', 'jobs', attachId, 'state.json')
/** Eine Nachricht im Verlauf; ihr `article` hat keinen Namen, nur die ID der Nachricht. */
const question = () => find(`[data-inbox-message="${questionId}"]`)
const runPhase = async () => JSON.parse(await readFile(runFile, 'utf8')).run.phase
const orchestrator = () =>
  inPage(async (id) => (await window.minimap.sessions.list()).sessions.find((session) => session.id === id), sessionId)
const lines = (...rows) => [...rows, ''].join('\n')

/** Der Orchestrator als beendete, archivierte Session mit Transkript; danach frei im Hintergrund. */
async function freeOrchestrator(cwd, createdAt) {
  await publish(archive, 'local_' + sessionId + '.json', JSON.stringify({ cliSessionId: sessionId, isArchived: true }))
  await mkdir(join(transcriptFile, '..'), { recursive: true })
  const message = { role: 'user', content: 'Orchestrator für den Inbox-Ersatzlauf.' }
  await writeFile(
    transcriptFile,
    JSON.stringify({ sessionId, cwd, timestamp: createdAt, type: 'user', message }) + '\n'
  )
}

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Dem Autopilot antworten', () => {
    const state = useStartState()

    test('Die Antwort aus der Inbox setzt den angehaltenen Autopilot-Lauf mit genau diesem Text fort', async () => {
      const createdAt = new Date().toISOString()
      await test.step('Umgebung Nordlicht öffnen: Der Orchestrator fragt und hält an', async () => {
        state.extra.push(transcriptFile, runFile, callFile, jobFile, ticketFolder, record)
        const cwd = await realpath(project)
        await mkdir(ticketFolder, { recursive: true })
        await writeFile(join(project, ticket), '# 13: Freigabe\n')
        await freeOrchestrator(cwd, createdAt)
        await openProject()
        await openInbox()
        await waitUntil(async () => (await orchestrator())?.archived, {
          timeoutMsg: 'Die Session ist nicht archiviert.'
        })
        const agents = JSON.parse(await readFile(agentsFile, 'utf8'))
        const entry = { id: attachId, sessionId, cwd, kind: 'background', state: 'done' }
        await writeFile(agentsFile, JSON.stringify([...agents, { ...entry, startedAt: Date.now() - 15_000 }]))
        await waitUntil(async () => {
          const session = await orchestrator()
          return session?.location === 'background' && session.status === 'free'
        })
        const { checkout } = await waitUntil(async () => {
          const current = await snapshot()
          return current.baseline > 0 && current.checkout !== undefined && current
        })
        const startedAt = Date.parse(createdAt) - 15_000
        const run = { sessionId, actor, threadId, questionId, ticket, cwd, checkout, startedAt, phase: 'active' }
        await writeFile(runFile, JSON.stringify({ root: cwd, run }))
        const chat = join(chatRoot, threadId)
        await mkdir(chat, { recursive: true })
        await publish(
          chat,
          'thread.md',
          lines('---', 'schema_version: 1', `id: ${threadId}`, `title: ${title}`, `created_at: ${createdAt}`).concat(
            lines(`created_by: ${actor}`, `participants: [human:owner, ${actor}]`, '---')
          )
        )
        await publish(
          chat,
          questionId + '.md',
          lines('---', 'schema_version: 1', `id: ${questionId}`, `thread_id: ${threadId}`, `created_at: ${createdAt}`)
            .concat(lines(`from: ${actor}`, 'to: [human:owner]', 'kind: question', `correlation_id: ${questionId}`))
            .concat(lines('expects_response: true', `session_id: ${sessionId}`))
            .concat(lines(`references: [{kind: ticket, path: ${ticket}}]`, '---', 'Darf ich weitermachen?'))
        )
        await expect.poll(runPhase, { timeout: 20_000 }).toBe('waiting')
      })

      await test.step('„Zurück zu den Sessions“: Die Frage steht unter „Was dich braucht“', async () => {
        await backToGrid()
        await expect(byRole('button', new RegExp(title), byRole('region', 'Was dich braucht'))).toBeVisible()
      })

      await test.step('Frage öffnen, Antwort schreiben', async () => {
        await byRole('button', new RegExp(title), byRole('region', 'Was dich braucht')).click()
        await question().getByRole('textbox').first().fill(answer)
        await expect(question().getByRole('textbox').first()).toHaveValue(answer)
      })

      await test.step('„Antworten“: Der Lauf geht weiter', async () => {
        // Was Claude Code für die gestoppte Session im Hintergrund hinterlegt.
        await mkdir(join(jobFile, '..'), { recursive: true })
        const respawnFlags = ['--setting-sources', '', '--settings', JSON.stringify({ disableAllHooks: true })]
        respawnFlags.push('--strict-mcp-config', '--permission-mode', 'dontAsk')
        const cwd = await realpath(project)
        await writeFile(jobFile, JSON.stringify({ backend: 'daemon', cwd, sessionId, state: 'stopped', respawnFlags }))
        await byRole('button', 'Antworten', question()).click()
        await expect.poll(runPhase, { timeout: 20_000 }).toBe('resumed')
      })

      await test.step('claude --bg --resume bekam genau die Antwort', async () => {
        expect(JSON.parse(await readFile(callFile, 'utf8'))).toEqual(['--bg', '--resume', sessionId, '--', answer])
      })

      await test.step('Die Session arbeitet wieder (agents.json)', async () => {
        const agents = JSON.parse(await readFile(agentsFile, 'utf8'))
        expect(agents.find((entry) => entry.sessionId === sessionId)?.status).toBe('busy')
      })
    })
  })
})
