import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { liveJobAttachId, startedSessionId } from '@src/main/adapters/claude-data/jobs'
import { sid } from '@tests/fakes/session-id'

describe('liveJobAttachId', () => {
  const sessionId = sid('7be53172-d72c-4dd8-82d2-b5d0a6ad760c')

  it('nennt die kurze ID eines laufenden Jobs dieser Session, sonst nichts', async () => {
    const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-job-')))
    try {
      const job = join(root, 'jobs', '7be53172')
      await mkdir(job, { recursive: true })
      const write = (state: object) => writeFile(join(job, 'state.json'), JSON.stringify({ sessionId, ...state }))

      await write({ state: 'idle' })
      expect(await liveJobAttachId(root, sessionId)).toBe('7be53172')
      await write({ state: 'stopped' })
      expect(await liveJobAttachId(root, sessionId)).toBeUndefined()
      await write({ state: 'idle', sessionId: '7be53172-0000-4000-8000-000000000000' })
      expect(await liveJobAttachId(root, sessionId)).toBeUndefined()
      expect(await liveJobAttachId(root, sid('ffffffff-d72c-4dd8-82d2-b5d0a6ad760c'))).toBeUndefined()
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  })
})

describe('startedSessionId', () => {
  const sessionId = '7be53172-d72c-4dd8-82d2-b5d0a6ad760c'
  const launchedAt = Date.parse('2026-12-01T10:00:00Z')

  /** Ein Job-Ordner mit `state.json`; `undefined` lässt die Datei weg, ein Text steht wörtlich darin. */
  async function withJob(state: object | string | undefined, check: (root: string) => Promise<void>): Promise<void> {
    const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-job-')))
    try {
      const job = join(root, 'jobs', '7be53172')
      await mkdir(job, { recursive: true })
      if (state !== undefined)
        await writeFile(join(job, 'state.json'), typeof state === 'string' ? state : JSON.stringify(state))
      await check(root)
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  }

  const fresh = (cwd: string, more: object = {}) => ({
    sessionId,
    cwd,
    createdAt: '2026-12-01T10:00:05Z',
    state: 'working',
    ...more
  })

  it('nennt die volle ID des soeben gestarteten Jobs', async () => {
    await withJob(undefined, async (root) => {
      await writeFile(join(root, 'jobs', '7be53172', 'state.json'), JSON.stringify(fresh(root)))
      expect(await startedSessionId(root, '7be53172', root, launchedAt)).toBe(sessionId)
    })
  })

  it('nennt nichts ohne Datensatz, mit falscher kurzer ID oder unlesbarem Inhalt', async () => {
    await withJob(undefined, async (root) => {
      expect(await startedSessionId(root, '7be53172', root, launchedAt)).toBeUndefined()
      expect(await startedSessionId(root, '../evil', root, launchedAt)).toBeUndefined()
    })
    await withJob('kein JSON', async (root) => {
      expect(await startedSessionId(root, '7be53172', root, launchedAt)).toBeUndefined()
    })
    await withJob('null', async (root) => {
      expect(await startedSessionId(root, '7be53172', root, launchedAt)).toBeUndefined()
    })
  })

  it.each<[string, (cwd: string) => object]>([
    ['ohne gültige volle ID', (cwd) => fresh(cwd, { sessionId: 'kaputt' })],
    [
      'mit einer ID, die nicht zur kurzen passt',
      (cwd) => fresh(cwd, { sessionId: 'ffffffff-d72c-4dd8-82d2-b5d0a6ad760c' })
    ],
    ['in einem anderen Ordner', (cwd) => fresh(cwd, { cwd: join(cwd, 'anders') })],
    ['mit einem relativen Ordner', () => fresh('', { cwd: 'relativ' })],
    ['ohne Zeitpunkt', (cwd) => fresh(cwd, { createdAt: 5 })],
    ['von vor dem Start', (cwd) => fresh(cwd, { createdAt: '2026-12-01T09:59:59Z' })],
    ['aus der Zukunft', (cwd) => fresh(cwd, { createdAt: '2999-01-01T00:00:00Z' })],
    ['eines beendeten Jobs', (cwd) => fresh(cwd, { state: 'stopped' })]
  ])('nennt nichts für einen Job %s', async (_, state) => {
    await withJob(undefined, async (root) => {
      await writeFile(join(root, 'jobs', '7be53172', 'state.json'), JSON.stringify(state(root)))
      expect(await startedSessionId(root, '7be53172', root, launchedAt)).toBeUndefined()
    })
  })
})
