import { showInbox } from './support/inbox-fixture.mjs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot, expect, find, inPage, test, waitUntil } from '../support/harness.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { project, sidebarTab, treeRow } from './support/shared.mjs'

const agent = 'e2e-verlauf'
const title = 'Privater Inbox-Turn'
const logText = 'Nur über die Zustellungsdetails lesbar.'
const profileFolder = join(project, '.minimap', 'agents')
const profile = join(profileFolder, `${agent}.md`)
const transcripts = join(e2eRoot, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
const activityPath = join(e2eRoot, 'agents.json')

async function createTurn() {
  const started = await inPage(
    (target) =>
      window.minimap.inbox.createChat({
        title: 'Inbox-Verlauf prüfen',
        mode: 'addressed',
        body: 'INBOX_REPLY',
        to: [`agent:${target}`],
        kind: 'question',
        expectsResponse: true,
        references: []
      }),
    agent
  )
  if (!('ok' in started)) throw new Error('Inbox-Chat fehlt')
  return started.id
}

async function turnSession(threadId) {
  return waitUntil(() =>
    inPage(async (id) => {
      const { deliveries } = await window.minimap.inbox.deliveries()
      return deliveries.find((delivery) => delivery.threadId === id && delivery.status === 'completed')?.sessionId
    }, threadId)
  )
}

async function fixtureSession(path, id, originalActivity) {
  const message = {
    type: 'assistant',
    sessionId: id,
    cwd: project,
    timestamp: new Date().toISOString(),
    message: { role: 'assistant', content: [{ type: 'text', text: logText }] }
  }
  await writeFile(
    path,
    [message, { type: 'custom-title', sessionId: id, customTitle: title }]
      .map((row) => JSON.stringify(row))
      .join('\n') + '\n'
  )
  await writeFile(
    activityPath,
    JSON.stringify([
      ...JSON.parse(originalActivity),
      {
        sessionId: id,
        id: id.slice(0, 8),
        cwd: project,
        kind: 'background',
        status: 'idle',
        startedAt: Date.now()
      }
    ])
  )
}

nordlicht(({ openProject }) => {
  test('blendet eine Inbox-Session in Sessions aus und zeigt ihren Verlauf nur lesend', async () => {
    test.setTimeout(75_000)
    const originalActivity = await readFile(activityPath, 'utf8')
    let threadId
    let path
    try {
      await mkdir(profileFolder, { recursive: true })
      await writeFile(
        profile,
        '---\nschema_version: 1\nid: e2e-verlauf\nname: E2E Verlauf\nactivation: addressed\nallowed_targets: [human:owner]\n---\n'
      )
      await openProject()
      await showInbox()
      await waitUntil(() =>
        inPage(async (id) => {
          const inbox = await window.minimap.inbox.list()
          return inbox.baseline > 0 && inbox.profiles.some((profile) => profile.id === id)
        }, agent)
      )
      const before = await inPage(() => window.minimap.sessions.list())
      const overview = await inPage(() => window.minimap.sessions.overviews())

      threadId = await createTurn()
      const id = await turnSession(threadId)
      path = join(transcripts, `${id}.jsonl`)
      await fixtureSession(path, id, originalActivity)
      await waitUntil(() =>
        inPage(async (session) => {
          const result = await window.minimap.inbox.transcript(session)
          return 'ok' in result && result.history.length > 0
        }, id)
      )
      const visible = await inPage(() => window.minimap.sessions.list())
      expect(visible.sessions.map((session) => session.id)).toEqual(before.sessions.map((session) => session.id))
      expect(await inPage(() => window.minimap.sessions.overviews())).toEqual(overview)
      expect(await inPage((session) => window.minimap.sessions.resume(session), id)).toMatchObject({
        outcome: 'failed'
      })
      expect(
        await inPage(
          (session) => window.minimap.terminal.attach({ sessionId: session, size: { rows: 24, cols: 80 } }),
          id
        )
      ).toMatchObject({ ok: false })
      expect(await inPage((session) => window.minimap.inbox.transcript(session), before.sessions[0].id)).toEqual({
        reason: 'missing'
      })
      await sidebarTab('sessions').click()
      await expect(treeRow(title)).not.toBeAttached()

      await find('.chat-item*=Inbox-Verlauf prüfen').click()
      await find('.conversation .delivery-button').click()
      await find('button=Verlauf ansehen', find('.inbox-delivery-dialog')).click()
      const dialog = find('.inbox-transcript-dialog')
      await expect(dialog).toContainText('nur lesen')
      await expect(dialog).toContainText(logText)
      await expect(dialog.getByRole('button', { name: /Fortsetzen|Übernehmen/ })).toHaveCount(0)
      await find('button=Zurück', dialog).click()
      await expect(find('.inbox-delivery-dialog')).toBeVisible()
    } finally {
      await writeFile(activityPath, originalActivity)
      if (path) await rm(path, { force: true })
      if (threadId) await rm(join(project, '.minimap', 'chats', threadId), { recursive: true, force: true })
      await rm(profile, { force: true })
    }
  })
})
