/** Der Worker eines weiteren Kontos (mehrere-konten/03, R1): Anfragen, Absturz, Hängen und Ende, mit einem Ersatz-Thread. */
import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { accountSessionStore } from '@src/main/adapters/claude-data/session-thread'
import type { StoreReply, StoreRequest } from '@src/main/adapters/claude-data/session-worker'
import { FOLDER_ANSWER_MS } from '@src/shared/accounts/folder-answer'
import { sid } from '@tests/fakes/session-id'

vi.mock('@src/main/adapters/claude-data/session-worker?modulePath', () => ({ default: '' }))

const id = sid('0c0ffee0-0000-4000-8000-000000000001')

class FakeThread extends EventEmitter {
  requests: StoreRequest[] = []
  terminate = vi.fn()
  postMessage(request: StoreRequest): void {
    this.requests.push(request)
  }
  reply(at: number, reply: { value: unknown } | { error: string }): void {
    this.emit('message', { id: this.requests[at]!.id, ...reply } as StoreReply)
  }
}

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-konto-'))
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})

function setup() {
  const threads: FakeThread[] = []
  const start = vi.fn((_folder: string) => {
    const thread = new FakeThread()
    threads.push(thread)
    return thread
  })
  return { threads, start, store: accountSessionStore(folder, start) }
}

it('startet den Worker erst mit der ersten Anfrage und ordnet die Antworten zu', async () => {
  const { threads, start, store } = setup()
  expect(start).not.toHaveBeenCalled()
  const info = store.getSessionInfo(id)
  const renamed = store.renameSession(id, 'Neu', '/repo')
  const archived = store.archiveSession(id, '/repo')
  expect(start).toHaveBeenCalledExactlyOnceWith(folder)
  const [thread] = threads
  expect(thread!.requests.map(({ op, args }) => [op, args])).toEqual([
    ['getSessionInfo', [id]],
    ['renameSession', [id, 'Neu', '/repo']],
    ['archiveSession', [id, '/repo']]
  ])
  thread!.reply(2, { value: undefined })
  thread!.reply(1, { error: 'nicht gefunden' })
  thread!.reply(0, { value: { sessionId: id } })
  // Eine Antwort ohne Anfrage zählt nicht.
  thread!.emit('message', { id: 99, value: 1 })
  expect(await info).toEqual({ sessionId: id })
  await expect(renamed).rejects.toThrow('nicht gefunden')
  expect(await archived).toBeUndefined()
})

it('liest nach einem Absturz einmal mit einem neuen Worker nach, schreibt aber nie doppelt', async () => {
  const { threads, store } = setup()
  const read = store.getSessionInfo(id)
  const written = expect(store.renameSession(id, 'Neu', '/repo')).rejects.toThrow('worker-ended')
  threads[0]!.emit('error')
  threads[0]!.emit('exit')
  await written
  await vi.waitFor(() => expect(threads).toHaveLength(2))
  expect(threads[1]!.requests.map(({ op }) => op)).toEqual(['getSessionInfo'])
  threads[1]!.reply(0, { value: { sessionId: id } })
  expect(await read).toEqual({ sessionId: id })
  const again = store.getSessionInfo(id)
  threads[1]!.emit('exit')
  await vi.waitFor(() => expect(threads).toHaveLength(3))
  threads[2]!.emit('exit')
  await expect(again).rejects.toThrow('worker-ended')
  expect(threads).toHaveLength(3)
})

it('beendet einen Worker, der nicht antwortet; die nächste Anfrage bekommt einen neuen', async () => {
  vi.useFakeTimers()
  const { threads, store } = setup()
  const hanging = expect(store.getSessionInfo(id)).rejects.toThrow('worker-timeout')
  await vi.advanceTimersByTimeAsync(30_000)
  await hanging
  expect(threads[0]!.terminate).toHaveBeenCalledOnce()
  const next = store.getSessionInfo(id)
  threads[1]!.reply(0, { value: undefined })
  expect(await next).toBeUndefined()
})

it('hält einen Ordner, der nie antwortet, nach kurzer Zeit für nicht lesbar und startet dafür keinen Worker', async () => {
  vi.useFakeTimers()
  const start = vi.fn(() => new FakeThread())
  const look = vi.fn(() => new Promise<void>(() => {}))
  const store = accountSessionStore(folder, start, look)
  const listing = expect(store.listSessions()).rejects.toThrow('folder-silent')
  await vi.advanceTimersByTimeAsync(FOLDER_ANSWER_MS)
  await listing
  await expect(store.listSessions()).rejects.toThrow('folder-silent')
  await expect(store.getSessionInfo(id)).rejects.toThrow('folder-silent')
  expect(await store.answers()).toBe(false)
  expect(look).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
})

it('endet mit dem Konto und startet danach nicht mehr', async () => {
  const { threads, start, store } = setup()
  const open = expect(store.getSessionInfo(id)).rejects.toThrow('worker-disposed')
  store.dispose()
  await open
  expect(threads[0]!.terminate).toHaveBeenCalledOnce()
  await expect(store.getSessionInfo(id)).rejects.toThrow('worker-disposed')
  expect(start).toHaveBeenCalledOnce()
})

it('meldet einen fehlenden oder defekten Ordner als Fehler, einen neuen ohne Verlauf nicht', async () => {
  const { threads, start, store } = setup()
  const empty = store.listSessions()
  await vi.waitFor(() => expect(threads[0]?.requests).toHaveLength(1))
  threads[0]!.reply(0, { value: [] })
  expect(await empty).toEqual([])
  mkdirSync(join(folder, 'projects'))
  const full = store.listSessions()
  await vi.waitFor(() => expect(threads[0]!.requests).toHaveLength(2))
  threads[0]!.reply(1, { value: [{ sessionId: id }] })
  expect(await full).toHaveLength(1)
  rmSync(join(folder, 'projects'), { recursive: true })
  writeFileSync(join(folder, 'projects'), '')
  await expect(store.listSessions()).rejects.toThrow()
  rmSync(folder, { recursive: true })
  await expect(store.listSessions()).rejects.toThrow()
  expect(threads[0]!.requests).toHaveLength(2)
  expect(start).toHaveBeenCalledOnce()
})
