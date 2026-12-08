import { mkdirSync, mkdtempSync, rmSync, writeFileSync, type BigIntStats, type Stats } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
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

it('liest die erste Zeile neu, wenn die Datei ersetzt oder gekürzt wurde', async () => {
  const root = mkdtempSync(join(tmpdir(), 'minimap-transcripts-'))
  try {
    mkdirSync(join(root, 'projects', 'p'), { recursive: true })
    const file = join(root, 'projects', 'p', 'kind.jsonl')
    const derived = (id: string): string =>
      `${JSON.stringify({ type: 'derived-from', sessions: [{ id, via: 'launch' }] })}\n`
    const stats = (dev: number, ino: number, size: number) => ({ dev, ino, size, mtimeMs: 1 }) as unknown as Stats
    let update!: (parts: string[], file: string, removed: boolean, stats?: Stats) => unknown
    vi.mocked(watchFolder).mockImplementation(async (_root, folder) => {
      update = folder.update
    })
    const index = await watchTranscripts(root, vi.fn(), { error: vi.fn() })
    const parts = ['p', 'kind.jsonl']

    writeFileSync(file, derived('eltern-alt'))
    update(parts, file, false, stats(1, 7, 100))
    expect(await index.launchedFrom(['kind'])).toBe('eltern-alt')

    // Gleiche Datei, nur gewachsen: Die erste Zeile bleibt, der Stand aus dem Speicher gilt.
    writeFileSync(file, derived('eltern-neu'))
    update(parts, file, false, stats(1, 7, 200))
    expect(await index.launchedFrom(['kind'])).toBe('eltern-alt')

    // Ersetzt (andere Datei-ID): Nun gilt die neue erste Zeile.
    update(parts, file, false, stats(1, 8, 300))
    expect(await index.launchedFrom(['kind'])).toBe('eltern-neu')

    // Gekürzt bei gleicher Datei-ID.
    writeFileSync(file, derived('eltern-kurz'))
    update(parts, file, false, stats(1, 8, 50))
    expect(await index.launchedFrom(['kind'])).toBe('eltern-kurz')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
