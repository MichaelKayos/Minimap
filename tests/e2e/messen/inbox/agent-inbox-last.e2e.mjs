import { randomUUID } from 'node:crypto'
import { unlink, writeFile } from 'node:fs/promises'
import { arch, cpus, release } from 'node:os'
import { join } from 'node:path'
import { expect, find, page, test, waitUntil } from '../../support/harness.mjs'
import {
  inboxFixture,
  inboxMarkdown,
  messageFields,
  owner,
  publish,
  showInbox,
  snapshot
} from '../../fake/support/inbox-fixture.mjs'
import { nordlicht } from '../../fake/support/nordlicht.mjs'

const threads = 100
const messagesPerThread = 100
const samples = 20
const sampleTimeoutMs = 20_000
const seedAllowanceMs = 300_000
const baselineTimeoutMs = 300_000
const timedTitle = 'Messchat 001'

function timedPath() {
  const output = process.env.MINIMAP_E2E_ARTIFACTS
  if (!output) throw new Error('Messung über tests/e2e/run.mjs starten.')
  return join(output, 'inbox-last.json')
}

function messageContents(threadId, id, body, date) {
  return inboxMarkdown(
    messageFields(threadId, id, {
      created_at: date,
      to: [owner],
      kind: 'message',
      expects_response: false
    }),
    body
  )
}

async function seed(files) {
  const chats = []
  for (let index = 0; index < threads; index++) {
    chats.push(await files.thread('Messchat ' + String(index + 1).padStart(3, '0'), { participants: [owner] }))
  }
  // Mit zehn Schreibern vorbereiten. Die eigentliche Messung veröffentlicht danach immer nur eine Datei.
  await Promise.all(
    Array.from({ length: 10 }, async (_, worker) => {
      for (let at = worker; at < chats.length; at += 10) {
        const chat = chats[at]
        if (!chat) continue
        const count = at === 0 ? messagesPerThread - 1 : messagesPerThread
        for (let atMessage = 0; atMessage < count; atMessage++) {
          const id = randomUUID()
          await writeFile(
            join(chat.folder, id + '.md'),
            messageContents(
              chat.id,
              id,
              'Verlauf ' + String(atMessage + 1),
              new Date(Date.UTC(2020, 0, 1, 0, 0, atMessage)).toISOString()
            )
          )
        }
      }
    })
  )
  const first = chats[0]
  if (!first) throw new Error('Der Messchat fehlt.')
  return first
}

nordlicht(({ openProject }) => {
  test('misst Inbox-Dateipublikation bis Sichtbarkeit bei zehntausend Nachrichten', async () => {
    test.setTimeout(seedAllowanceMs + baselineTimeoutMs + samples * sampleTimeoutMs + 30_000)
    const files = inboxFixture()
    /** @type {number[]} */
    const durations = []
    /** @type {number | undefined} */
    let baselineMs
    /** @type {number | undefined} */
    let failedSample
    let phase = 'fixture'
    const seedStartedAt = performance.now()
    /** @type {number | undefined} */
    let seedMs
    /** @type {number | undefined} */
    let baselineStartedAt
    try {
      const chat = await seed(files)
      seedMs = Math.round(performance.now() - seedStartedAt)
      phase = 'baseline'
      baselineStartedAt = performance.now()

      await openProject()
      await showInbox()
      await waitUntil(
        async () => {
          const model = await snapshot()
          const seeded = model.threads.filter(({ title }) => title.startsWith('Messchat '))
          return (
            model.baseline > 0 &&
            seeded.length === threads &&
            seeded.reduce((count, row) => count + row.messages.length, 0) === threads * messagesPerThread - 1
          )
        },
        { timeout: baselineTimeoutMs }
      )
      baselineMs = Math.round(performance.now() - baselineStartedAt)
      await find('.chat-item*=' + timedTitle).click()
      await expect(find('.timeline')).toBeVisible()

      phase = 'samples'
      /** @type {string | undefined} */
      let previous
      for (let index = 0; index < samples; index++) {
        const id = randomUUID()
        const file = join(chat.folder, id + '.md')
        const marker = 'Messnachricht ' + id
        if (previous) await unlink(previous)
        const published = await publish(
          chat.folder,
          id + '.md',
          messageContents(chat.id, id, marker, new Date().toISOString())
        )
        previous = file
        try {
          await page().waitForFunction(
            (marker) => {
              const timeline = document.querySelector('.timeline')
              const row = Array.from(timeline?.querySelectorAll('article .message-body') ?? []).find(
                (element) => element.textContent?.trim() === marker
              )
              if (!timeline || !row) return false
              const view = timeline.getBoundingClientRect()
              const content = row.getBoundingClientRect()
              return content.height > 0 && content.bottom > view.top && content.top < view.bottom
            },
            marker,
            { timeout: sampleTimeoutMs }
          )
          durations.push(Math.round(performance.now() - published))
        } catch (error) {
          failedSample = index + 1
          throw error
        }
      }
      phase = 'complete'
    } finally {
      const sorted = durations.toSorted((a, b) => a - b)
      const p95Ms = sorted.length === samples ? (sorted[Math.ceil(sorted.length * 0.95) - 1] ?? null) : null
      const result = {
        timestamp: new Date().toISOString(),
        platform: process.platform,
        node: process.version,
        arch: arch(),
        systemRelease: release(),
        cpu: cpus()[0]?.model,
        logicalCores: cpus().length,
        threads,
        messages: threads * messagesPerThread,
        phase,
        seedMs: seedMs ?? Math.round(performance.now() - seedStartedAt),
        baselineMs:
          baselineMs ??
          (baselineStartedAt === undefined ? undefined : Math.round(performance.now() - baselineStartedAt)),
        baselineTimeoutMs,
        sampleTimeoutMs,
        failedSample,
        requestedSamples: samples,
        durationsMs: durations,
        p95Ms,
        targetMs: 1000,
        withinTarget: p95Ms === null ? null : p95Ms <= 1000
      }
      console.log('[inbox-last] ' + JSON.stringify(result))
      await writeFile(timedPath(), JSON.stringify(result, null, 2) + '\n')
      await files.cleanup()
    }
  })
})
