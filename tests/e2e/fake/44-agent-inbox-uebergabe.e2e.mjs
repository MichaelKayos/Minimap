import { showInbox } from './support/inbox-fixture.mjs'
import { randomUUID } from 'node:crypto'
import { link, mkdir, rm, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { stringify } from 'yaml'
import { expect, find, findAll, inPage, test, waitUntil } from '../support/harness.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { project } from './support/shared.mjs'

const chatRoot = join(project, '.minimap', 'chats')
const profileRoot = join(project, '.minimap', 'agents')
const owner = 'human:owner'
const relay = 'agent:e2e-inbox-relay'
const reviewer = 'agent:e2e-inbox-review'
const third = 'agent:e2e-inbox-third'
const participants = [owner, relay, reviewer, third]

function markdown(fields, body = '') {
  return ['---', stringify({ schema_version: 1, ...fields }).trimEnd(), '---', body, ''].join('\n')
}

async function publish(folder, name, content) {
  const temp = join(folder, randomUUID() + '.tmp')
  await writeFile(temp, content, { flag: 'wx' })
  try {
    await link(temp, join(folder, name))
  } finally {
    await unlink(temp)
  }
}

async function scenario(openProject, run) {
  const created = []
  try {
    await mkdir(profileRoot, { recursive: true })
    await mkdir(chatRoot, { recursive: true })
    for (const { participant, name, model } of [
      { participant: relay, name: 'E2E Übergabe', model: 'inbox-relay' },
      { participant: reviewer, name: 'E2E Prüfung', model: 'inbox-review' },
      { participant: third, name: 'E2E Tests', model: 'inbox-third' }
    ]) {
      const id = participant.slice('agent:'.length)
      const path = join(profileRoot, id + '.md')
      await writeFile(
        path,
        markdown({
          id,
          name,
          model,
          activation: 'addressed',
          allowed_targets: participants.filter((entry) => entry !== participant)
        }),
        { flag: 'wx' }
      )
      created.push(path)
    }
    await openProject()
    await showInbox()
    await waitUntil(() =>
      inPage(async () => {
        const model = await window.minimap.inbox.list()
        return model.baseline > 0 && model.profiles.some(({ id }) => id === 'e2e-inbox-third')
      })
    )

    await run(async ({ title, from, to, body, kind = 'assignment', correlationId, round }) => {
      const threadId = randomUUID()
      const messageId = randomUUID()
      const folder = join(chatRoot, threadId)
      await mkdir(folder)
      created.push(folder)
      const time = new Date().toISOString()
      await publish(
        folder,
        'thread.md',
        markdown({
          id: threadId,
          title,
          created_at: time,
          created_by: from,
          participants,
          mode: 'addressed',
          lifecycle: 'open'
        })
      )
      await publish(
        folder,
        messageId + '.md',
        markdown(
          {
            id: messageId,
            thread_id: threadId,
            created_at: time,
            from,
            to,
            kind,
            correlation_id: correlationId ?? messageId,
            reply_to: null,
            expects_response: true,
            ...(round ? { round: true } : {})
          },
          body
        )
      )
      return { threadId, messageId }
    })
  } finally {
    for (const path of created.reverse()) await rm(path, { recursive: true, force: true })
  }
}

function thread(id) {
  return inPage(async (id) => {
    const snapshot = await window.minimap.inbox.list()
    return snapshot.threads.find((thread) => thread.id === id)
  }, id)
}

function deliveries(id) {
  return inPage(async (id) => {
    const snapshot = await window.minimap.inbox.deliveries()
    return snapshot.deliveries.filter(({ threadId }) => threadId === id)
  }, id)
}

nordlicht(({ openProject }) => {
  test('stellt eine direkte Datei-Übergabe und genau eine strukturierte Weitergabe an denselben Zielagenten zu', async () => {
    test.setTimeout(75_000)
    await scenario(openProject, async (create) => {
      const start = await create({
        title: 'Ausgangsauftrag für Übergaben',
        from: owner,
        to: [relay],
        body: 'Bitte Übergabe vorbereiten.'
      })
      await waitUntil(async () => (await deliveries(start.threadId))[0]?.status === 'completed')
      const external = await create({
        title: 'Übergabe aus einem Agenten-Chat',
        from: relay,
        to: [reviewer],
        kind: 'handoff',
        correlationId: start.messageId,
        body: [
          '## Ziel',
          'INBOX_REPLY',
          '## Quelle',
          'Ausgangsauftrag',
          '## Entscheidungen',
          'Keine',
          '## Geänderte Artefakte',
          'Keine',
          '## Offene Fragen',
          'Keine',
          '## Nächster Schritt',
          'Antworten'
        ].join('\n')
      })
      await find('.chat-item*=Übergabe aus einem Agenten-Chat').click()
      await expect(find('.message-body*=Antwort der Ersatz-CLI')).toBeVisible()
      const response = (await thread(external.threadId))?.messages.find(({ kind }) => kind === 'response')
      expect(response).toMatchObject({ replyTo: external.messageId, correlationId: start.messageId, to: [relay] })
      expect(await deliveries(external.threadId)).toHaveLength(1)

      const explicit = await create({
        title: 'Strukturierter Weitergabeauftrag',
        from: owner,
        to: [relay],
        body: 'INBOX_DELEGATE'
      })
      await waitUntil(async () => (await thread(explicit.threadId))?.messages.some(({ kind }) => kind === 'response'))
      const messages = (await thread(explicit.threadId))?.messages ?? []
      const handoffs = messages.filter(({ kind }) => kind === 'handoff')
      expect(handoffs).toHaveLength(1)
      expect(handoffs[0]).toMatchObject({
        replyTo: explicit.messageId,
        correlationId: explicit.messageId,
        to: [reviewer]
      })
      expect(messages.find(({ kind }) => kind === 'response')).toMatchObject({ replyTo: handoffs[0]?.id })
      expect(await deliveries(explicit.threadId)).toHaveLength(2)
    })
  })

  test('stellt eine ausdrücklich markierte Runde im adressierten Chat drei Agenten genau einmal zu', async () => {
    test.setTimeout(75_000)
    await scenario(openProject, async (create) => {
      const { threadId, messageId } = await create({
        title: 'Drei Prüfungen in einer Runde',
        from: owner,
        to: [relay, reviewer, third],
        body: 'INBOX_REPLY',
        round: true
      })
      await find('.chat-item*=Drei Prüfungen in einer Runde').click()
      await waitUntil(
        async () => (await deliveries(threadId)).filter(({ status }) => status === 'completed').length === 3
      )
      await expect(findAll('.message-body*=Antwort der Ersatz-CLI')).toHaveCount(3)
      const replies = (await thread(threadId))?.messages.filter(({ kind }) => kind === 'response') ?? []
      expect(replies.map(({ from }) => from).sort()).toEqual([relay, reviewer, third].sort())
      expect(replies.every(({ replyTo, expectsResponse }) => replyTo === messageId && !expectsResponse)).toBe(true)
      expect(await deliveries(threadId)).toHaveLength(3)
    })
  })
})
