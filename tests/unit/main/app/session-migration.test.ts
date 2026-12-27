import { createAppData } from '@src/main/adapters/app-data'
import { jsonNativeHistory, decodeNative } from '@src/main/adapters/app-data/native-history'
import { readSources } from '@src/main/adapters/app-data/migration-source'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { sessionIdSchema } from '@src/shared/brands'
import { migrateProfile } from '@src/main/app/session-migration'
import { qualifyStorage } from '@src/main/app/qualify-session-storage'
import { storageClient } from '@src/main/ports/session-storage'
import { database } from '@src/main/adapters/sqlite/worker'
import { memorySessionStorage } from '@tests/fakes/session-storage'
import { restoreCopy, sqliteMigration } from '@src/main/adapters/sqlite/profile'
import { createSqliteStorage } from '@src/main/adapters/sqlite'
vi.mock('@src/main/adapters/sqlite/worker?modulePath', () => ({ default: '' }))

const source = fileURLToPath(new URL('../../../../src/main/adapters/sqlite/worker.ts', import.meta.url))
const open = (path: string) => {
  const execute = database(path)
  return storageClient(async (request) => execute(request))
}
const id = (value: string) => parse(sessionIdSchema, value)
const sessionId = id('b26ed63f-8ae6-4daa-9320-9e234eacb754')
const snapshot = {
  sessionId,
  phase: 'free',
  accountId: 'one',
  providerId: 'codex',
  threadId: 'thread',
  sequence: 1,
  lastRun: null
}
const event = { sessionId, kind: 'completed', sequence: 1, runId: 'turn' }
const entry = {
  kind: 'native',
  cwd: '/repo',
  environment: '/repo',
  conversation: { snapshot, history: [{ commandId: 'turn', prompt: 'Text', events: [event] }] }
}
const native = JSON.stringify({ version: 1, format: 1, entries: [entry] })
const claude = { instance: 'profile', scope: 'one', account: 'account', thread: 'child', predecessors: ['old'] }
const options = { claude: [claude] }
const markdown = '---\r\nsessions: [child, remote]\r\n---\r\n'
let root: string
const file = (name: string) => join(root, name)
const write = (name: string, value: string) => writeFile(file(name), value)
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'minimap-qualification-'))
  await mkdir(file('templates'))
  await write('native-sessions.json', native)
  await write('started-from.json', JSON.stringify({ child: 'parent' }))
  await write(
    'layouts.json',
    JSON.stringify({
      '/repo': { root: { kind: 'pane', content: { kind: 'session', id: 'old', reading: true } }, active: 0 }
    })
  )
  await write('templates/start.md', '---\nname: Start\n---\nText')
  await write('ticket.md', markdown)
})
afterEach(async () => {
  await rm(root, { force: true, recursive: true })
})

it('übernimmt Verlauf, Alias und Beziehungen ohne Anbieterzugriff und probt die Rücksicherung auf einer Kopie', async () => {
  const begin = performance.now()
  const result = await migrateProfile(sqliteMigration(root, open), options)
  const migrated = performance.now()
  if ('reason' in result) throw Error(result.reason)
  const store = createSqliteStorage(file('sessions.sqlite'), source)
  try {
    expect(await store.migrated()).toEqual({ value: true })
    if (process.env['MINIMAP_MEASURE_MIGRATION'])
      console.info('Migration (ms)', { migration: migrated - begin, worker: performance.now() - migrated })
    expect(await store.payload(sessionId)).toEqual({ value: expect.any(String) })
    const payload = await store.payload(sessionId)
    expect('value' in payload && JSON.parse(payload.value ?? 'null')).toEqual(entry)
    const history = await store.events(sessionId, 0)
    expect('value' in history && history.value.map((row) => JSON.parse(row.data))).toEqual([event])
    expect(
      await store.resolve({ provider: 'claude', instance: 'other', account: 'account', scope: 'one', thread: 'old' })
    ).toEqual({ value: 'child' })
    expect(await store.relations(id('child'))).toEqual({
      value: [{ kind: 'relation', sessionId: 'child', target: 'parent', relation: 'started-from' }]
    })
  } finally {
    await store.close()
  }
  expect(await readFile(file('ticket.md'), 'utf8')).toBe(markdown)
  expect(await migrateProfile(sqliteMigration(root, open), options)).toEqual({ value: 'current' })
  await write('native-sessions.json', 'neu')
  const restoring = performance.now()
  const restored = await restoreCopy(result.value)
  if (process.env['MINIMAP_MEASURE_MIGRATION']) console.info('Rücksicherung (ms)', performance.now() - restoring)
  if ('reason' in restored) throw Error(restored.reason)
  for (const name of ['layouts.json', 'templates/start.md', 'started-from.json'])
    expect(await readFile(join(restored.value, name))).toEqual(await readFile(file(name)))
  expect(await readFile(join(restored.value, 'native-sessions.json'), 'utf8')).toBe(native)
  expect(await readFile(file('native-sessions.json'), 'utf8')).toBe('neu')
})

it('prüft die SQLite-Sicherung vor der Umschaltung und verwirft veränderte Sicherungen', async () => {
  const initial = open(file('sessions.sqlite'))
  expect(await initial.migrated()).toEqual({ value: false })
  await initial.close()
  const result = await migrateProfile(sqliteMigration(root, open), options)
  if ('reason' in result) throw Error(result.reason)
  const restored = await restoreCopy(result.value)
  if ('reason' in restored) throw Error(restored.reason)
  const db = open(join(restored.value, 'sessions.sqlite'))
  expect(await db.migrated()).toEqual({ value: false })
  await db.close()
  await writeFile(join(result.value, 'started-from.json'), '{}')
  expect(await restoreCopy(result.value)).toEqual({ reason: 'corrupt' })
})

it.each([undefined, '', '../minimap-qualification-abcdef', 'profile'])(
  'verweigert fremde Prüfpfade wie %s',
  async (name) => {
    expect(await qualifyStorage(name)).toBe(2)
  }
)

it('startet vor Einführung nativer Sessions ohne Bindung fremder Ticketverweise', async () => {
  const legacy = await mkdtemp(file('legacy-'))
  const result = await migrateProfile(sqliteMigration(legacy, open), options)
  expect(result).toEqual({ value: expect.any(String) })
  const db = open(join(legacy, 'sessions.sqlite'))
  expect(await db.session(id('remote'))).toEqual({ value: undefined })
  await db.close()
})

it.each([
  ['layouts.json', '{"x":1}'],
  ['templates/start.md', 'ohne Kopf'],
  ['started-from.json', '{"a":3}']
])('blockiert beschädigte Quellen wie %s', async (name, contents) => {
  await write(name, contents)
  expect(await migrateProfile(sqliteMigration(root, open), options)).toEqual({ reason: 'corrupt' })
})

it('verknüpft gleiche externe IDs aus verschiedenen Speicherbereichen nicht automatisch', async () => {
  const result = await migrateProfile(sqliteMigration(root, open), {
    claude: [claude, { ...claude, instance: 'two', scope: 'two' }]
  })
  expect(result).toEqual({ reason: 'conflict' })
})

it.each(['locked', 'checked', 'backed-up', 'restored', 'verified', 'published'] as const)(
  'startet nach Abbruch bei %s erneut',
  async (stage) => {
    const result = await migrateProfile(sqliteMigration(root, open), {
      ...options,
      checkpoint: (point) => {
        if (stage === point) throw Error('Abbruch')
      }
    })
    expect(result).toEqual({ reason: 'storage' })
    const restart = await migrateProfile(sqliteMigration(root, open), options)
    expect(restart).toEqual({ value: stage === 'published' ? 'current' : expect.any(String) })
    expect(await readFile(file('native-sessions.json'), 'utf8')).toBe(native)
  },
  30000
)

it.each([
  ['{', 'corrupt'],
  ['{"format":2}', 'unsupported-version'],
  ['{"version":2}', 'unsupported-version']
])('weist %s ohne Änderung zurück', async (contents, reason) => {
  await write('native-sessions.json', contents)
  expect(await migrateProfile(sqliteMigration(root, open), options)).toEqual({ reason })
  expect(await readFile(file('native-sessions.json'), 'utf8')).toBe(contents)
})
it('sperrt einen zweiten Migrationslauf und erkennt eine zwischenzeitliche Änderung', async () => {
  const result = await migrateProfile(sqliteMigration(root, open), {
    ...options,
    checkpoint: async (stage) => {
      if (stage === 'verified') {
        expect(await migrateProfile(sqliteMigration(root, open), options)).toEqual({ reason: 'busy' })
        await write('started-from.json', '{}')
      }
    }
  })
  expect(result).toEqual({ reason: 'conflict' })
})
it('trennt eine kollidierende Claude-ID und verweigert deren unqualifizierten Verweis', async () => {
  const outcome = await migrateProfile(sqliteMigration(root, open), { claude: [{ ...claude, thread: sessionId }] })
  expect(outcome).toEqual({ reason: 'conflict' })
  expect(await readFile(file('native-sessions.json'), 'utf8')).toBe(native)
})

it('prüft den Zwischenbestand getrennt vom Ziel auch ohne Datenbankdatei', async () => {
  const target = memorySessionStorage()
  const stage = memorySessionStorage()
  const files = new Map([['native-sessions.json', new TextEncoder().encode(native)]])
  const store = target()
  const result = await migrateProfile(
    async (run) => {
      try {
        return await run({
          target: store,
          decode: readSources,
          exists: false,
          read: async () => ({ value: files }),
          backup: async () => ({
            value: {
              location: 'kopie',
              restoreCopy: async () => ({ value: structuredClone(files) }),
              openStage: async () => ({ value: stage() })
            }
          })
        })
      } finally {
        await store.close()
      }
    },
    {
      claude: [],
      checkpoint: async (point) => {
        if (point === 'verified') {
          expect(await stage().migrated()).toEqual({ value: true })
          expect(await store.migrated()).toEqual({ value: false })
        }
      }
    }
  )
  expect(result).toEqual({ value: 'kopie' })
  expect(await target().migrated()).toEqual({ value: true })
})

it('liest denselben Verlauf nach erneutem Öffnen aus JSON und dem isolierten SQLite-Register', async () => {
  const history = () => jsonNativeHistory(createAppData(file))
  const original = history().load()
  if ('reason' in original) throw Error(original.reason)
  expect(history().replace(original.value)).toEqual({ value: true })
  expect(history().load()).toEqual(original)
  const migration = sqliteMigration(root, open)
  expect(await migrateProfile(migration, options)).toHaveProperty('value')
  expect(await migrateProfile(migration, options)).toEqual({ value: 'current' })
  const register = open(file('sessions.sqlite'))
  try {
    const payload = await register.payload(sessionId)
    if ('reason' in payload || !payload.value) throw Error('Verlauf fehlt')
    expect(decodeNative({ format: 1, entries: [JSON.parse(payload.value)] })).toEqual(original)
    expect(
      await register.resolve({
        provider: 'codex',
        instance: 'native',
        scope: 'legacy-native',
        account: 'one',
        thread: 'thread'
      })
    ).toEqual({ value: sessionId })
    expect(await register.migrate([])).toEqual({ reason: 'conflict' })
  } finally {
    await register.close()
  }
  expect(history().load()).toEqual(original)
})
