import type { BigIntStats } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it, vi } from 'vitest'
import { watchTranscripts } from './transcripts'
import { watchFolder } from './watch-folder'

vi.mock('./watch-folder', () => ({ watchFolder: vi.fn() }))

it('nennt die Änderungszeit auch aus einem BigInt-Zeitstempel des Dateiwächters', async () => {
  const cwd = resolve('projekt')
  const stats = { mtimeMs: 1_767_000_000_001n, mtimeNs: 1_767_000_000_001_250_000n } as BigIntStats
  vi.mocked(watchFolder).mockImplementation(async (root, folder) => {
    folder.update(['projekt', 'abc.jsonl'], resolve(root, 'projekt', 'abc.jsonl'), false, stats)
  })

  const index = await watchTranscripts(cwd, vi.fn(), { error: vi.fn() })

  expect(index.modifiedAt('abc')).toBe(1_767_000_000_001.25)
})
