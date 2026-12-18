import { mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile, appendFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { createInboxReadModel, type InboxReadModel } from '@src/main/agent-inbox'
import { DeliveryInput } from '@src/main/agent-inbox/delivery-input'
import { DeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { chokidarFileWatcher } from '@src/main/adapters/chokidar/file-watcher'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { readSettledCheckout } from '@src/main/git'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import type { InboxSnapshot } from '@src/shared/agent-inbox/model'
import type { WatchEvent } from '@src/main/ports/file-watcher'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import { memoryFiles } from '@tests/fakes/memory-files'

const threadId = 'ce5e6404-bd3a-49fd-ae35-140fc9919d6c'
const first = '5c4eedad-4d24-42b7-a205-d609c7c24b78'
const second = '1c4eedad-4d24-42b7-a205-d609c7c24b78'
const third = '3c4eedad-4d24-42b7-a205-d609c7c24b78'
const fourth = '7c4eedad-4d24-42b7-a205-d609c7c24b78'
const metadata = `---
schema_version: 1
id: ${threadId}
title: Review
created_at: 2026-12-11T10:00:00Z
created_by: human:owner
participants: [human:owner, agent:reviewer]
---
`
const message = (id: string, extra = '') => `---
schema_version: 1
id: ${id}
thread_id: ${threadId}
created_at: 2026-12-11T10:01:00Z
from: human:owner
to: [agent:reviewer]
kind: question
correlation_id: ${id}
expects_response: true
${extra ? extra + '\n' : ''}---
`
const waitForOptions = { timeout: 5_000, interval: 25 }

describe('Dateien und Wächter der Inbox', () => {
  let temp: string
  let root: AbsolutePath
  let folder: string
  let model: InboxReadModel
  let watching: Mock<(root: string) => void>
  let closing: Mock<() => void>
  let touched: (() => void) | undefined

  beforeEach(async () => {
    temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-inbox-')))
    root = absolutePath(join(temp, 'project'))
    folder = join(root, '.minimap', 'chats', threadId)
    await mkdir(folder, { recursive: true })
    await mkdir(join(root, '.git'))
    await writeFile(join(root, '.git', 'HEAD'), 'ref: refs/heads/main\n')
    await writeFile(join(folder, 'thread.md'), metadata)
    const realWatcher = chokidarFileWatcher({ checkMs: 40 })
    watching = vi.fn()
    closing = vi.fn()
    model = createInboxReadModel({
      files: environmentFiles,
      watcher: {
        watch(root, rule, listener) {
          watching(root)
          const watch = realWatcher.watch(root, rule, listener)
          touched = () => listener({ kind: 'touched', path: root })
          return {
            close() {
              closing()
              watch.close()
            }
          }
        }
      },
      branchOf: (path) => readSettledCheckout(path, nodeGitFiles),
      log: { error: vi.fn() }
    })
  })

  afterEach(async () => {
    model.dispose()
    await rm(temp, { recursive: true, force: true })
  })

  it('teilt Baseline und Wächter, liest atomare und gestückelte Nachrichten und meldet jede Änderung einmal', async () => {
    await writeFile(join(folder, `${first}.md`), message(first) + 'Historie')
    const left = vi.fn<(value: InboxSnapshot) => void>()
    const right = vi.fn<(value: InboxSnapshot) => void>()
    const a = model.subscribe(root, left)
    const b = model.subscribe(root, right)
    await vi.waitFor(async () => {
      const snapshot = await a.read()
      expect(snapshot.baseline).toBe(1)
      expect(snapshot.threads[0]?.messages[0]).toMatchObject({ id: first, isNew: false })
    }, waitForOptions)
    expect(await b.read()).toEqual(await a.read())
    expect(watching).toHaveBeenCalledExactlyOnceWith(root)

    const temporary = join(folder, 'nachricht.tmp')
    await writeFile(temporary, message(second) + 'Atomar')
    await rename(temporary, join(folder, `${second}.md`))
    const thirdFile = join(folder, `${third}.md`)
    await writeFile(thirdFile, '---\nschema_version: ')
    await appendFile(thirdFile, message(third).slice('---\nschema_version: '.length))
    await appendFile(thirdFile, 'In Stücken geschrieben')
    touched?.()
    touched?.()
    await vi.waitFor(async () => {
      const snapshot = await a.read()
      expect(snapshot.diagnostics).toEqual([])
      expect(snapshot.threads[0]?.messages).toMatchObject([
        { id: second, body: 'Atomar', isNew: true },
        { id: third, body: 'In Stücken geschrieben', isNew: true },
        { id: first, body: 'Historie', isNew: false }
      ])
    }, waitForOptions)
    expect(left.mock.calls).toEqual(right.mock.calls)
    const accepted = left.mock.calls.filter(([snapshot]) =>
      snapshot.threads[0]?.messages.some(({ id }) => id === second)
    )
    expect(accepted).toHaveLength(1)

    const deleted = join(temp, 'entfernt')
    await rename(folder, deleted)
    await vi.waitFor(async () => expect((await a.read()).threads).toEqual([]), waitForOptions)
    a.dispose()
    expect(closing).not.toHaveBeenCalled()
    b.dispose()
    expect(closing).toHaveBeenCalledOnce()
  })

  it('behandelt vorhandene Nachrichten beim Wiederöffnen als Historie', { timeout: 15_000 }, async () => {
    const agents = join(root, '.minimap', 'agents')
    await mkdir(agents)
    await writeFile(
      join(agents, 'reviewer.md'),
      '---\nschema_version: 1\nid: reviewer\nname: Prüfung\nactivation: addressed\nallowed_targets: [human:owner]\n---\n'
    )
    const thread = join(folder, 'thread.md')
    await writeFile(thread, metadata.replace('title: Review', 'title: Review\nlifecycle: archived'))
    const subscription = model.subscribe(root, vi.fn())
    await vi.waitFor(async () => expect((await subscription.read()).baseline).toBe(1), waitForOptions)
    await writeFile(join(folder, first + '.md'), message(first) + 'Archivierte Frage')
    await vi.waitFor(async () => {
      expect((await subscription.read()).threads[0]).toMatchObject({
        lifecycle: 'archived',
        messages: [{ id: first, archivedHistory: true }]
      })
    }, waitForOptions)

    // Diese Datei entsteht noch im Archiv, unmittelbar vor dem Wiederöffnen.
    await writeFile(join(folder, second + '.md'), message(second) + 'Späte Archivfrage')
    await writeFile(thread, metadata)
    await vi.waitFor(async () => {
      const current = (await subscription.read()).threads[0]
      expect(current?.lifecycle).toBe('open')
      expect(current?.messages).toHaveLength(2)
      expect(current?.messages.every(({ archivedHistory }) => archivedHistory)).toBe(true)
    }, waitForOptions)

    const journal = new DeliveryJournal(
      { lines: [], append: async () => ({ ok: true }), close: async () => {} },
      () => {}
    )
    const ids = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002']
    const takeId = () => ids.shift() ?? ''
    await new DeliveryInput(await subscription.read()).reconcile(journal, takeId, 10_000)
    expect(journal.deliveries.size).toBe(0)

    await writeFile(join(folder, third + '.md'), message(third) + 'Neue Frage')
    await vi.waitFor(async () => {
      expect((await subscription.read()).threads[0]?.messages.find(({ id }) => id === third)?.isNew).toBe(true)
    }, waitForOptions)
    await new DeliveryInput(await subscription.read()).reconcile(journal, takeId, 10_001)
    expect([...journal.deliveries.values()]).toMatchObject([{ messageId: third, status: 'queued' }])
  })

  it('stellt bei Dateikonflikt, Checkout und Journalverlust keine Historie zu', { timeout: 15_000 }, async () => {
    const subscription = model.subscribe(root, vi.fn())
    await vi.waitFor(async () => expect((await subscription.read()).baseline).toBe(1), waitForOptions)
    const firstFile = join(folder, `${first}.md`)
    await writeFile(firstFile, message(first) + 'Erste Fassung')
    await vi.waitFor(
      async () => expect((await subscription.read()).threads[0]?.messages[0]?.isNew).toBe(true),
      waitForOptions
    )
    await writeFile(firstFile, message(first) + 'Ersetzt')
    await vi.waitFor(async () => {
      const snapshot = await subscription.read()
      expect(snapshot.threads[0]?.messages[0]).toMatchObject({ isNew: false, body: 'Ersetzt' })
      expect(snapshot.diagnostics).toContainEqual(expect.objectContaining({ reason: 'message-changed' }))
    }, waitForOptions)

    const lock = join(root, '.git', 'index.lock')
    await writeFile(lock, '')
    await writeFile(join(folder, `${second}.md`), message(second) + 'Aus dem Checkout')
    await vi.waitFor(async () => {
      const snapshot = await subscription.read()
      const found = snapshot.threads[0]?.messages.find(({ id }) => id === second)
      expect(found?.isNew).toBe(false)
    }, waitForOptions)
    await writeFile(join(root, '.git', 'HEAD'), 'ref: refs/heads/anderer-branch\n')
    await rm(lock)
    touched?.()
    await vi.waitFor(async () => {
      const snapshot = await subscription.read()
      expect(snapshot.baseline).toBe(2)
      expect(snapshot.threads[0]?.messages.every(({ isNew }) => !isNew)).toBe(true)
    }, waitForOptions)

    await writeFile(join(folder, `${third}.md`), message(third) + 'Nach der Baseline')
    await vi.waitFor(
      async () => expect((await subscription.read()).threads[0]?.messages.some(({ isNew }) => isNew)).toBe(true),
      waitForOptions
    )
    await model.resetBaseline(root)
    const reset = await subscription.read()
    expect(reset.baseline).toBe(3)
    expect(reset.threads[0]?.messages.every(({ isNew }) => !isNew)).toBe(true)
  })

  it('lehnt Verweise außerhalb des Ordners und Nachrichtendateien mit falschen IDs ab', async () => {
    const outside = join(temp, 'fremd')
    await mkdir(outside)
    await writeFile(join(outside, 'privat.md'), '# Fremd')
    await symlink(outside, join(root, 'umweg'), 'junction')
    await writeFile(
      join(folder, `${first}.md`),
      message(first, 'references: [{kind: artifact, path: umweg/privat.md}]') + 'Unsicher'
    )
    await writeFile(
      join(folder, `${third}.md`),
      message(third, 'context: {artifacts: [umweg/privat.md]}').replace('schema_version: 1', 'schema_version: 2') +
        'Unsicherer Kontext'
    )
    await writeFile(join(folder, `${second}.md`), message(third) + 'Falsche ID')
    await writeFile(join(folder, `${fourth}.md`), message(fourth, 'reply_to: ' + fourth) + 'Selbstreferenz')
    const subscription = model.subscribe(root, vi.fn())
    await vi.waitFor(async () => {
      const snapshot = await subscription.read()
      expect(snapshot.baseline).toBe(1)
      expect(snapshot.threads[0]?.messages).toEqual([])
      expect(snapshot.diagnostics.map(({ reason }) => reason)).toEqual([
        'id-mismatch',
        'unsafe-reference',
        'unsafe-reference',
        'missing-reply'
      ])
    }, waitForOptions)
  })

  // Früher E2E (alter Fall 45-agent-inbox-haertung), nach unten gezogen mit testing/50.
  it('lässt einen Chat-Ordner aus, der als Verknüpfung nach außen zeigt', async () => {
    const foreignId = '9c4eedad-4d24-42b7-a205-d609c7c24b78'
    const outside = join(temp, 'fremd', foreignId)
    await mkdir(outside, { recursive: true })
    await writeFile(join(outside, 'thread.md'), metadata.replace(threadId, foreignId).replace('Review', 'Fremd'))
    await symlink(outside, join(root, '.minimap', 'chats', foreignId), 'junction')
    const subscription = model.subscribe(root, vi.fn())
    await vi.waitFor(async () => {
      const snapshot = await subscription.read()
      expect(snapshot.baseline).toBe(1)
      expect(snapshot.threads.map(({ id }) => id)).toEqual([threadId])
    }, waitForOptions)
  })
})

it('liest begrenzt viele Chats gleichzeitig und liefert sie geordnet', async () => {
  const ids = Array.from({ length: 11 }, (_, at) => String(at).padStart(8, '0') + '-bd3a-49fd-ae35-140fc9919d6c')
  const files = memoryFiles(
    Object.fromEntries(ids.toReversed().map((id) => [`.minimap/chats/${id}/thread.md`, metadata.replace(threadId, id)]))
  )
  let active = 0
  let peak = 0
  const scan = await createInboxScanner(
    {
      ...files,
      async readText(...args) {
        active++
        peak = Math.max(peak, active)
        try {
          return await files.readText(...args)
        } finally {
          active--
        }
      }
    },
    absolutePath('/projekt')
  )()
  expect(peak).toBe(8)
  expect(scan.threads.map(({ id }) => id)).toEqual(ids)
  expect(scan.diagnostics).toEqual([])
})

it('liest nach einer Dateimeldung nur den betroffenen Chat und nach einem Baseline-Wechsel alle Chats', async () => {
  const root = absolutePath(join(tmpdir(), 'inbox-ersatz'))
  const otherId = '93ea6465-8ee8-498d-a40b-826fcd958a01'
  const changedThread = entryPath('.minimap', 'chats', threadId, 'thread.md')
  const otherThread = entryPath('.minimap', 'chats', otherId, 'thread.md')
  const files = memoryFiles({
    [changedThread]: metadata,
    [otherThread]: metadata.replace(threadId, otherId),
    '.minimap/agents/reviewer.md': '---\nschema_version: 1\nid: reviewer\nname: Prüfung\n---\n',
    '.minimap/agents/falsch.md': '---\nschema_version: 1\nid: abweichend\nname: Prüfung\n---\n'
  })
  const readText = vi.fn(files.readText)
  let changed: ((event: WatchEvent) => void) | undefined
  const model = createInboxReadModel({
    files: { ...files, readText },
    watcher: {
      watch(_root, _rule, on) {
        changed = on
        on({ kind: 'ready' })
        return { close() {} }
      }
    },
    branchOf: async () => null,
    log: { error: vi.fn() }
  })
  try {
    const subscription = model.subscribe(root, vi.fn())
    const initial = await subscription.read()
    expect(initial.baseline).toBe(1)
    expect(initial.profiles).toMatchObject([{ id: 'reviewer', name: 'Prüfung' }])
    expect(initial.diagnostics).toContainEqual({
      entry: '.minimap/agents/falsch.md',
      kind: 'profile',
      reason: 'id-mismatch'
    })
    readText.mockClear()

    await files.writeText(root, changedThread, metadata.replace('title: Review', 'title: Neuer Titel'), 'any')
    changed?.({ kind: 'touched', path: join(root, changedThread) })
    await vi.waitFor(async () => {
      expect((await subscription.read()).threads).toContainEqual(expect.objectContaining({ title: 'Neuer Titel' }))
    }, waitForOptions)
    expect(readText.mock.calls.some(([, entry]) => entry === changedThread)).toBe(true)
    expect(readText.mock.calls.some(([, entry]) => entry === otherThread)).toBe(false)

    readText.mockClear()
    await model.resetBaseline(root)
    expect((await subscription.read()).baseline).toBe(2)
    expect(readText.mock.calls.some(([, entry]) => entry === otherThread)).toBe(true)
  } finally {
    model.dispose()
  }
})

it('prüft doppelte IDs auch in wiederverwendeten Chats und liest Dateiverweise erneut', async () => {
  const root = absolutePath(join(tmpdir(), 'inbox-ersatz'))
  const otherId = '93ea6465-8ee8-498d-a40b-826fcd958a01'
  const refId = '93ea6465-8ee8-498d-a40b-826fcd958a02'
  const firstMessage = entryPath('.minimap', 'chats', threadId, first + '.md')
  const duplicate = entryPath('.minimap', 'chats', otherId, first + '.md')
  const referenced = entryPath('.minimap', 'chats', refId, 'thread.md')
  const files = memoryFiles({
    [firstMessage]: message(first) + 'Frage',
    [entryPath('.minimap', 'chats', threadId, 'thread.md')]: metadata,
    [entryPath('.minimap', 'chats', otherId, 'thread.md')]: metadata.replace(threadId, otherId),
    [referenced]: metadata
      .replace(threadId, refId)
      .replace('participants:', 'references: [{kind: artifact, path: file.md}]\nparticipants:')
  })
  const readText = vi.fn(files.readText)
  const scanner = createInboxScanner({ ...files, readText, checkReference: async () => entryPath('file.md') }, root)
  await scanner()
  readText.mockClear()

  expect(
    await files.writeText(root, duplicate, message(first).replace(threadId, otherId) + 'Kopie', 'absent')
  ).toMatchObject({ version: expect.any(String) })
  const result = await scanner(new Set([otherId]))
  expect(readText.mock.calls.some(([, entry]) => entry === firstMessage)).toBe(false)
  expect(readText.mock.calls.some(([, entry]) => entry === referenced)).toBe(true)
  expect(result.diagnostics.filter(({ reason }) => reason === 'duplicate-id')).toHaveLength(2)
  expect(result.threads.every(({ messages }) => messages.length === 0)).toBe(true)
})
