import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { sessionIdSchema } from '@src/shared/brands'
import { storageClient, type SessionStorage } from '@src/main/ports/session-storage'
import { database } from '@src/main/adapters/sqlite/worker'
import { memorySessionStorage } from '@tests/fakes/session-storage'
import { createSqliteStorage } from '@src/main/adapters/sqlite'
import { fileURLToPath } from 'node:url'
const workerBundle = () => fileURLToPath(new URL('../../../../../src/main/adapters/sqlite/worker.ts', import.meta.url))

vi.mock('@src/main/adapters/sqlite/worker?modulePath', () => ({ default: '' }))
const sessionId = parse(sessionIdSchema, 'eins')
const target = parse(sessionIdSchema, 'zwei')
const session = { kind: 'session', sessionId, generation: 1, data: 'Übersicht' } as const
const alias = { provider: 'claude', instance: 'profil', scope: 'speicher', account: 'konto', thread: 'thread' }
const binding = { kind: 'alias', sessionId, alias } as const
const relation = { kind: 'relation', sessionId, target, relation: 'start' } as const
const event = { kind: 'event', sessionId, generation: 1, sequence: 1, id: 'a', data: 'Verlauf' } as const
const ok = { value: true }
const conflict = { reason: 'conflict' }

describe.each([
  {
    name: 'SQLite',
    create: (directory: string) => () => {
      const execute = database(join(directory, 'test.db'))
      return storageClient(async (request) => execute(request))
    }
  },
  { name: 'Speicherersatz', create: memorySessionStorage }
])('$name', ({ create }) => {
  let store: SessionStorage
  let open: () => SessionStorage
  let directory: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-storage-'))
    open = create(directory)
    store = open()
  })
  afterEach(async () => {
    await store.close()
    await rm(directory, { force: true, recursive: true })
  })

  it('schaltet nur einen vollständigen Import um und erkennt ihn nach Neustart', async () => {
    expect(await store.migrate([session, session])).toEqual(conflict)
    expect(await store.migrated()).toEqual({ value: false })
    expect(await store.session(sessionId)).toEqual({ value: undefined })
    expect(await store.migrate([session, binding, event])).toEqual(ok)
    expect(await store.close()).toEqual(ok)
    expect(await store.page()).toEqual({ reason: 'storage' })
    store = open()
    expect(await store.migrated()).toEqual(ok)
    expect(await store.migrate([])).toEqual(conflict)
    expect(await store.session(sessionId)).toEqual({ value: session })
    expect(await store.resolve(alias)).toEqual({ value: sessionId })
    expect(await store.events(sessionId, 1)).toEqual({ value: [event] })
  })
  it('erlaubt keine Übernahme eines belegten Alias durch ein zweites Profil', async () => {
    expect(await store.commit([session, binding])).toEqual(ok)
    const shared = { ...alias, instance: 'anderes' }
    const second = { ...session, sessionId: target }
    expect(await store.commit([second, { ...binding, sessionId: target, alias: shared }])).toEqual(conflict)
    expect(await store.resolve(shared)).toEqual({ value: sessionId })
    expect(await store.resolve({ ...shared, account: 'anderes' })).toEqual({ value: undefined })
    expect(await store.commit([{ ...binding, alias: { ...shared, account: '' } }])).toEqual(conflict)
    expect(await store.page()).toEqual({ value: [session] })
    expect(await store.migrate([])).toEqual(conflict)
  })
  it('blättert durch Register und Beziehungen und verwirft verwaiste Beziehungen', async () => {
    const second = { ...session, sessionId: target }
    expect(await store.commit([session, relation])).toEqual(conflict)
    expect(await store.commit([session, second, relation])).toEqual(ok)
    expect(await store.page(1, 1)).toEqual({ value: [second] })
    expect(await store.relations(sessionId)).toEqual({ value: [relation] })
    expect(await store.relations(sessionId, 1)).toEqual({ value: [] })
  })
  it('prüft Generation, Folge und Ereignis-ID pro Generation', async () => {
    const second = { ...event, id: 'b', sequence: 2 }
    expect(await store.commit([session, second])).toEqual({ reason: 'gap' })
    expect(await store.commit([session, event])).toEqual(ok)
    expect(await store.commit([{ ...event, sequence: 2 }])).toEqual(conflict)
    expect(await store.commit([{ ...event, id: 'b' }])).toEqual(conflict)
    expect(await store.commit([second])).toEqual(ok)
    expect(await store.events(sessionId, 1, 1, 1)).toEqual({ value: [second] })
    const next = { ...session, kind: 'update', generation: 2 } as const
    expect(await store.commit([{ ...next, generation: 3 }])).toEqual({ reason: 'gap' })
    expect(await store.commit([next, { ...event, generation: 2 }])).toEqual(ok)
    expect(await store.commit([{ ...next, generation: 1 }])).toEqual({ reason: 'stale' })
    expect(await store.commit([event])).toEqual({ reason: 'stale' })
    expect(await store.session(sessionId)).toEqual({ value: { ...session, generation: 2 } })
  })
  it('löscht Cache ohne dauerhafte Historie oder Übersicht zu verändern', async () => {
    const cache = { kind: 'cache', sessionId, data: 'temporär' } as const
    expect(await store.commit([session, cache, { kind: 'payload', sessionId, data: 'dauerhaft' }])).toEqual(ok)
    expect(await store.cache(sessionId)).toEqual({ value: 'temporär' })
    expect(await store.commit([{ ...cache, data: null }])).toEqual(ok)
    expect(await store.cache(sessionId)).toEqual({ value: undefined })
    expect(await store.payload(sessionId)).toEqual({ value: 'dauerhaft' })
    expect(await store.page()).toEqual({ value: [session] })
  })
  it('schreibt keine verwaisten Inhalte und trennt Ereignisse verschiedener Sessions', async () => {
    expect(await store.commit([{ kind: 'cache', sessionId, data: null }])).toEqual(ok)
    expect(await store.commit([{ kind: 'payload', sessionId, data: 'fremd' }])).toEqual(conflict)
    expect(await store.commit([session, event, { ...session, sessionId: target }, relation])).toEqual(ok)
    expect(await store.events(target, 1)).toEqual({ value: [] })
    expect(await store.relations(target)).toEqual({ value: [] })
    expect(await store.payload(sessionId)).toEqual({ value: undefined })
    expect(await store.commit([relation])).toEqual(conflict)
  })
})

describe('SQLite im Arbeits-Thread', () => {
  let directory: string
  let path: string
  let store: SessionStorage
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-storage-'))
    path = join(directory, 'register.db')
    store = createSqliteStorage(path, workerBundle())
  })
  afterEach(async () => {
    await store.close()
    await rm(directory, { force: true, recursive: true })
  })
  it('lehnt ein lückenhaftes Schema vor dem Schreiben ab und gibt die Verbindung frei', async () => {
    const execute = database(path)
    expect(execute({ op: 'commit', changes: [session] })).toBe(true)
    expect(execute({ op: 'close' })).toBe(true)
    const damaged = new DatabaseSync(path)
    damaged.exec('DROP TABLE payload')
    damaged.close()
    expect(await store.commit([{ ...session, sessionId: target }])).toEqual({ reason: 'corrupt' })
    const check = new DatabaseSync(path)
    check.exec('BEGIN EXCLUSIVE')
    expect(check.prepare('SELECT sessionId FROM sessions').all()).toEqual([{ sessionId }])
    check.exec('ROLLBACK')
    check.close()
  })
  it('unterscheidet beschädigte und neuere Dateien beim erneuten Öffnen', async () => {
    await writeFile(path, 'Das ist keine SQLite-Datenbank.')
    expect(await store.page()).toEqual({ reason: 'corrupt' })
    await writeFile(path, '')
    const newer = new DatabaseSync(path)
    newer.exec('PRAGMA user_version=9')
    newer.close()
    expect(await store.commit([session])).toEqual({ reason: 'unsupported-version' })
    const check = new DatabaseSync(path)
    expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: 9 })
    check.close()
  })
  it('wartet begrenzt auf Schreibsperren, ohne die Ereignisschleife zu blockieren', async () => {
    expect(await store.page()).toEqual({ value: [] })
    const other = new DatabaseSync(path)
    try {
      other.exec('BEGIN IMMEDIATE')
      let ran = false
      const timer = setTimeout(() => {
        ran = true
      }, 10)
      expect(await store.commit([session])).toEqual({ reason: 'busy' })
      clearTimeout(timer)
      expect(ran).toBe(true)
      other.exec('ROLLBACK')
      expect(await store.commit([session])).toEqual(ok)
    } finally {
      other.close()
    }
  })
  it(
    'liefert aus einer großen Historie begrenzte Seiten und schließt erst nach dem Lesen',
    { timeout: 15_000 },
    async () => {
      const entries = Array.from({ length: 2000 }, (_, i) => ({
        ...event,
        sequence: i + 1,
        id: String(i),
        data: 'a'.repeat(1024)
      }))
      expect(await store.commit([session, ...entries])).toEqual(ok)
      const requests = Array.from({ length: 8 }, (_, i) => store.events(sessionId, 1, i * 250, 10000))
      const close = store.close()
      let tick = false
      const timer = setImmediate(() => {
        tick = true
      })
      const pages = await Promise.all(requests)
      clearImmediate(timer)
      expect(tick).toBe(true)
      expect(pages.flatMap((page) => ('value' in page ? page.value : []))).toEqual(entries)
      expect(await close).toEqual(ok)
      expect(await store.page()).toEqual({ reason: 'storage' })
    }
  )
})
