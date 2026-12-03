import type { BigIntStats } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it, vi } from 'vitest'
import { sessionsOf } from './session-list'
import { watchTranscripts } from './transcripts'
import { watchFolder } from './watch-folder'
import type { ActivityWatch } from './activity'

vi.mock('./watch-folder', () => ({ watchFolder: vi.fn() }))

it('lädt Sessions mit einem BigInt-Zeitstempel aus dem Dateiwächter', async () => {
  const cwd = resolve('projekt')
  const expected = 1_767_000_000_001.25
  const stats = { mtimeMs: 1_767_000_000_001n, mtimeNs: 1_767_000_000_001_250_000n } as BigIntStats
  vi.mocked(watchFolder).mockImplementation(async (root, folder) => {
    folder.update(['projekt', 'abc.jsonl'], resolve(root, 'projekt', 'abc.jsonl'), false, stats)
  })

  const index = await watchTranscripts(cwd, vi.fn())
  const activity = {
    inBackground: () => [],
    firstStartOf: () => undefined,
    activityOf: () => ({ status: 'ended', location: 'nowhere' })
  } as unknown as ActivityWatch
  const sessions = await sessionsOf(cwd, [{ sessionId: 'abc', cwd, lastModified: 1, summary: 'Test' }],
    index, { isArchived: () => false }, activity)

  expect(sessions).toMatchObject([{ id: 'abc', lastActivity: expected }])
})
