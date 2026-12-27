// Zwei Konten mit echten Ordnern, dem echten Agent SDK und dem gebauten Worker (mehrere-konten/03, R1). Ein dritter
// Ordner ist nicht eingetragen. Alles liegt in einem frischen Temp-Ordner; das echte `~/.claude` bleibt unberührt, weil
// auch das erste Konto hier über einen Worker mit eigener Umgebung liest.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { rolldown } from 'rolldown'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { accountSessions } from '@src/main/app/account-sessions'
import { jsonAccountBindings } from '@src/main/adapters/app-data/account-bindings'
import { accountSessionStore, claudeData } from '@src/main/adapters/claude-data'
import type { AgentSessions } from '@src/main/ports/agent-provider'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'

vi.mock('@src/main/adapters/claude-data/session-worker?modulePath', () => ({ default: '' }))

const WORK = 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11'
const both = '0c0ffee0-0000-4000-8000-000000000001'
const onlyWork = '1c0ffee0-0000-4000-8000-000000000002'
const unregistered = '2c0ffee0-0000-4000-8000-000000000003'

let root: string
let worker: string
let cwd: string
const stores: { dispose(): void }[] = []

beforeAll(async () => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-konten-')))
  cwd = join(root, 'repo')
  mkdirSync(cwd)
  worker = join(root, 'session-worker.mjs')
  const bundle = await rolldown({
    input: join(import.meta.dirname, '../../../../src/main/adapters/claude-data/session-worker.ts'),
    platform: 'node'
  })
  await bundle.write({ file: worker, format: 'esm', codeSplitting: false })
  await bundle.close()
})
afterAll(() => {
  for (const store of stores) store.dispose()
  rmSync(root, { recursive: true, force: true, maxRetries: 3 })
})

/** Ein Konfigurationsordner mit Transkripten, wie Claude Code sie für Sessions in `cwd` schreibt. */
function configFolder(name: string, ids: string[]): string {
  const folder = join(root, name)
  const project = join(folder, 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'))
  mkdirSync(project, { recursive: true })
  for (const id of ids) {
    const line = {
      type: 'user',
      uuid: id,
      parentUuid: null,
      isSidechain: false,
      sessionId: id,
      cwd,
      timestamp: '2026-12-20T10:00:00.000Z',
      message: { role: 'user', content: `Auftrag in ${name}` }
    }
    writeFileSync(join(project, `${id}.jsonl`), JSON.stringify(line) + '\n')
  }
  return folder
}
/** Alle Dateien eines Ordners mit Inhalt. */
const content = (folder: string) =>
  Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => [entry.name, readFileSync(join(entry.parentPath, entry.name), 'utf8')])
  )

/** Die Sessions eines Ordners über den gebauten Worker, mit derselben Umgebung wie in der App. */
function sessionsIn(folder: string): AgentSessions {
  const store = accountSessionStore(
    folder,
    (path) => new Worker(worker, { env: { ...process.env, CLAUDE_CONFIG_DIR: path } })
  )
  stores.push(store)
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  const places = { claudeDir: () => folder, desktopSessionsDirs: () => [] } as never
  const data = claudeData(places, log, fakeFileWatcher(), store)
  return {
    listSessions: async () => ({ ok: true, value: await data.listSessions() }),
    metadata: data
  } as unknown as AgentSessions
}

it('liest, benennt um und archiviert je Konto in dessen Ordner; ein nicht eingetragener bleibt ungelesen', async () => {
  const before = { ...process.env }
  const first = configFolder('erstes', [both])
  const work = configFolder('arbeit', [both, onlyWork])
  const other = configFolder('fremd', [unregistered])
  const agents = new Map([[WORK, { sessions: sessionsIn(work) }]])
  const sessions = accountSessions(
    sessionsIn(first),
    {
      ids: () => [...agents.keys()],
      agentOf: (id) => agents.get(id),
      folderOf: (id) => (agents.has(id) ? work : undefined),
      onChanged: () => ({ dispose: () => {} })
    },
    jsonAccountBindings(memoryAppData().appData),
    () => first
  )
  const all = await sessions.listSessions()
  if (!all.ok) throw new Error(all.failure.message)
  const second = all.value.find(
    (row) => row.sessionId !== both && row.summary === 'Auftrag in arbeit' && row.sessionId !== onlyWork
  )
  expect(second?.sessionId).toMatch(new RegExp(`^[\\da-f]{8}-${both}$`))
  // Die in einem fremden Terminal gestartete Session des Kontos steht mit ihrem Ordner da (Q8), die fremde nicht.
  expect(all.value.map(({ sessionId, cwd: at }) => [sessionId, at]).toSorted()).toEqual(
    [both, onlyWork, second!.sessionId].map((id) => [id, cwd]).toSorted()
  )

  const untouched = content(first)
  await sessions.metadata.renameSession(second!.sessionId, 'Umbenannt', cwd)
  expect(await sessions.metadata.getSessionInfo(second!.sessionId)).toMatchObject({ summary: 'Umbenannt' })
  await sessions.metadata.archiveSession(second!.sessionId, cwd)
  expect(content(first)).toEqual(untouched)
  expect(content(work)[`${both}.jsonl`]).toContain('Umbenannt')
  const after = await sessions.listSessions()
  const archived = after.ok ? after.value.map((row) => [row.sessionId, row.archived === true]) : []
  expect(Object.fromEntries(archived)).toEqual({ [both]: false, [onlyWork]: false, [second!.sessionId]: true })
  expect(await sessions.metadata.getSessionInfo(sid(unregistered))).toBeUndefined()
  expect(Object.keys(content(other))).toEqual([`${unregistered}.jsonl`])
  expect({ ...process.env }).toEqual(before)
})
