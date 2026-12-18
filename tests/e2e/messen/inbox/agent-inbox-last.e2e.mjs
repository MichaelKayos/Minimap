import { setTimeout as delay } from 'node:timers/promises'
import { host } from '../../support/driver.mjs'
import { randomUUID } from 'node:crypto'
import { statfs, unlink, writeFile } from 'node:fs/promises'
import { arch, cpus, release, totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, find, inPage, page, test, waitUntil } from '../../support/harness.mjs'
import {
  inboxFixture,
  inboxMarkdown,
  messageFields,
  owner,
  publish,
  showInbox,
  snapshot
} from '../../support/inbox-fixture.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { backToGrid } from '../../support/shared.mjs'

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
  const slot = randomUUID()
  // Mit zehn Schreibern vorbereiten. Die eigentliche Messung veröffentlicht danach immer nur eine Datei.
  await Promise.all(
    Array.from({ length: 10 }, async (_, worker) => {
      for (let at = worker; at < chats.length; at += 10) {
        const chat = chats[at]
        if (!chat) continue
        const count = messagesPerThread
        for (let atMessage = 0; atMessage < count; atMessage++) {
          const id = at === 0 && atMessage === 0 ? slot : randomUUID()
          await writeFile(
            join(chat.folder, id + '.md'),
            messageContents(
              chat.id,
              id,
              atMessage === count - 1
                ? 'Messwert-' + String(at + 1).padStart(3, '0')
                : 'Verlauf ' + String(atMessage + 1),
              new Date(Date.UTC(2020, 0, 1, 0, 0, atMessage)).toISOString()
            )
          )
        }
      }
    })
  )
  const first = chats[0]
  if (!first) throw new Error('Der Messchat fehlt.')
  return { first, slot: join(first.folder, slot + '.md') }
}

/** Die Dauer umfasst echte Bedienung per Playwright bis zur sichtbaren Rückmeldung. */
async function elapsed(action) {
  const start = performance.now()
  await action()
  await inPage(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  return Math.round(performance.now() - start)
}

async function search(term) {
  return elapsed(async () => {
    await find('.chat-pane input.search').fill(term)
    await expect(find('mark=' + term, find('.chat-list'))).toBeVisible({ timeout: sampleTimeoutMs })
  })
}
async function clearSearch() {
  await find('.chat-pane input.search').fill('')
  await expect(find('.chat-item*=' + timedTitle)).toBeVisible({ timeout: sampleTimeoutMs })
}
async function switchThread(number) {
  const suffix = String(number).padStart(3, '0')
  return elapsed(async () => {
    await find('.chat-item*=Messchat ' + suffix).click()
    await expect(find('.conversation h2')).toHaveText('Messchat ' + suffix)
    await expect(find('.message-body*=Messwert-' + suffix)).toBeVisible({ timeout: sampleTimeoutMs })
  })
}
async function reopen() {
  await backToGrid()
  await expect(find('.inbox')).not.toBeVisible()
  return elapsed(async () => {
    await showInbox()
    await expect(find('.chat-pane input.search')).toBeEditable({ timeout: sampleTimeoutMs })
    await expect(find('.timeline')).toBeVisible({ timeout: sampleTimeoutMs })
  })
}
/** @param {number[]} values */
function stats(values, target) {
  const sorted = values.toSorted((a, b) => a - b)
  const p95 = values.length === samples ? (sorted[Math.ceil(samples * 0.95) - 1] ?? null) : null
  return { values, p95, target, withinTarget: p95 === null ? null : p95 <= target }
}

nordlicht(({ openProject }) => {
  test('misst Inbox-Dateipublikation bis Sichtbarkeit bei zehntausend Nachrichten', async () => {
    test.setTimeout(seedAllowanceMs + baselineTimeoutMs + samples * sampleTimeoutMs * 4 + 90_000)
    const files = inboxFixture()
    /** @type {number[]} */
    const durations = []
    /** @type {number | undefined} */
    let baselineMs
    /** @type {number | undefined} */
    let failedSample
    /** @type {number[]} */
    const searches = []
    /** @type {number[]} */
    const switches = []
    /** @type {number[]} */
    const openings = []
    /** @type {number[]} */
    const idle = []
    let indexMs
    let phase = 'fixture'
    const seedStartedAt = performance.now()
    /** @type {number | undefined} */
    let seedMs
    /** @type {number | undefined} */
    let baselineStartedAt
    try {
      const { first: chat, slot } = await seed(files)
      seedMs = Math.round(performance.now() - seedStartedAt)
      phase = 'baseline'
      baselineStartedAt = performance.now()

      await openProject()
      await host.viewport.set(1280, 900)
      await showInbox()
      const messages = find('[data-inbox-tab=messages]')
      await waitUntil(
        async () => {
          // Erst nach der Wiederherstellung ist die Navigation bedienbar.
          // Auch diese Wartezeit gehört zur ersten vollständigen Grundlinie.
          if (!(await messages.isVisible()) || !(await messages.isEnabled())) return false
          const model = await snapshot()
          const seeded = model.threads.filter(({ title }) => title.startsWith('Messchat '))
          return (
            model.baseline > 0 &&
            seeded.length === threads &&
            seeded.reduce((count, row) => count + row.messages.length, 0) === threads * messagesPerThread
          )
        },
        { timeout: baselineTimeoutMs }
      )
      baselineMs = Math.round(performance.now() - baselineStartedAt)
      if ((await messages.getAttribute('aria-current')) !== 'page') await messages.click()
      await find('button*=Alle', find('.filter-options')).click({ timeout: baselineTimeoutMs })
      await find('.chat-item*=' + timedTitle).click()
      await expect(find('.timeline')).toBeVisible()

      phase = 'index'
      indexMs = await search('Messwert-001')
      await clearSearch()
      phase = 'idle'
      await host.measure.cpuPercent()
      for (let index = 0; index < samples; index++) {
        await delay(1000)
        idle.push(await host.measure.cpuPercent())
      }
      for (let index = 0; index < samples; index++) {
        failedSample = index + 1
        phase = 'open'
        openings.push(await reopen())
        phase = 'switch'
        switches.push(await switchThread(index + 2))
        phase = 'search'
        searches.push(await search('Messwert-' + String(index + 3).padStart(3, '0')))
        await clearSearch()
      }
      await switchThread(1)
      failedSample = undefined
      phase = 'samples'
      let previous = slot
      for (let index = 0; index < samples; index++) {
        const id = randomUUID()
        const file = join(chat.folder, id + '.md')
        const marker = 'Messnachricht ' + id
        await unlink(previous)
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
        totalMemoryBytes: totalmem(),
        filesystemType: await statfs(dirname(timedPath()))
          .then((s) => s.type)
          .catch(() => null),
        indexMs,
        indexTargetMs: 10000,
        openingMs: stats(openings, 300),
        switchingMs: stats(switches, 100),
        searchMs: stats(searches, 150),
        idleCpuPercent: {
          values: idle,
          targetBelow: 1,
          mean: idle.length ? idle.reduce((a, b) => a + b, 0) / idle.length : null
        },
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
        targetMs: 500,
        withinTarget: p95Ms === null ? null : p95Ms <= 500
      }
      console.log('[inbox-last] ' + JSON.stringify(result))
      await writeFile(timedPath(), JSON.stringify(result, null, 2) + '\n')
      await host.viewport.clear()
      await files.cleanup()
    }
  })
})
