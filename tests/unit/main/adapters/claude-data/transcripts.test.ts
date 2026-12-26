import { mkdirSync, mkdtempSync, rmSync, writeFileSync, type BigIntStats, type Stats } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { followHistory } from '@src/main/adapters/claude-data/history'
import { readTranscriptSummary } from '@src/main/adapters/claude-data/jsonl-reader'
import { watchTranscripts } from '@src/main/adapters/claude-data/transcripts'
import { watchFolder } from '@src/main/adapters/claude-data/watch-folder'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid, sids } from '@tests/fakes/session-id'

vi.mock('@src/main/adapters/claude-data/watch-folder', () => ({ watchFolder: vi.fn() }))
vi.mock('@src/main/adapters/claude-data/jsonl-reader', () => ({ readTranscriptSummary: vi.fn() }))
vi.mock('@src/main/adapters/claude-data/history', () => ({ followHistory: vi.fn() }))

const readHistoryFile = vi.fn<ReturnType<typeof followHistory>>()

/** Der Griff des nachgebauten Wächters. */
const closed = { close: (): void => undefined }

it('nennt die Änderungszeit auch aus einem BigInt-Zeitstempel des Dateiwächters', async () => {
  const cwd = resolve('projekt')
  const stats = { mtimeMs: 1_767_000_000_001n, mtimeNs: 1_767_000_000_001_250_000n } as BigIntStats
  vi.mocked(watchFolder).mockImplementation(async (root, folder) => {
    folder.update(['projekt', 'abc.jsonl'], resolve(root, 'projekt', 'abc.jsonl'), false, stats)
    return closed
  })

  const index = await watchTranscripts(
    cwd,
    vi.fn(),
    { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
    fakeFileWatcher()
  )

  expect(index.modifiedAt(sid('abc'))).toBe(1_767_000_000_001.25)
})

describe('Änderungen an den Dateien', () => {
  const claudeDir = resolve('claude')
  const transcript = resolve(claudeDir, 'projects', 'projekt', 'abc.jsonl')
  const metadata = { kind: 'metadata', sessionId: sid('abc') }
  const stats = (size: number, ino = 1) => ({ dev: 1, ino, size, mtimeMs: size }) as Stats

  async function watched() {
    let update!: Parameters<typeof watchFolder>[1]['update']
    vi.mocked(watchFolder).mockImplementation(async (_root, folder) => {
      update = folder.update
      return closed
    })
    const index = await watchTranscripts(
      claudeDir,
      vi.fn(),
      { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
      fakeFileWatcher()
    )
    return { index, update }
  }

  beforeEach(() => {
    vi.mocked(readTranscriptSummary).mockReset().mockResolvedValue({})
    readHistoryFile.mockReset().mockResolvedValue({ value: [] })
    vi.mocked(followHistory).mockReturnValue(readHistoryFile)
  })

  it('übergeht fremde Dateien', async () => {
    const { update } = await watched()
    expect(update(['projekt', 'notiz.txt'], resolve(claudeDir, 'notiz.txt'), false, stats(1))).toBe(false)
    expect(update(['projekt', 'abc', 'anderes', 'x.json'], resolve(claudeDir, 'x.json'), false, stats(1))).toBe(false)
  })

  it('erkennt ein Anhängen an dieselbe Datei, sonst nur neue Metadaten', async () => {
    const { index, update } = await watched()
    expect(update(['projekt', 'abc.jsonl'], transcript, false, stats(10))).toEqual(metadata)
    expect(index.modifiedAt(sid('abc'))).toBe(10)
    expect(update(['projekt', 'abc.jsonl'], transcript, false, stats(20))).toEqual({
      kind: 'append',
      sessionId: sid('abc')
    })
    expect(update(['projekt', 'abc.jsonl'], transcript, false, stats(20))).toEqual(metadata)
    expect(update(['projekt', 'abc.jsonl'], transcript, false, stats(30, 2))).toEqual(metadata)
    expect(update(['projekt', 'abc.jsonl'], transcript, false, stats(15))).toEqual(metadata)
    expect(update(['projekt', 'abc.jsonl'], transcript, false)).toEqual(metadata)
    expect(index.modifiedAt(sid('abc'))).toBeUndefined()
    expect(update(['projekt', 'abc.jsonl'], transcript, false, stats(40))).toEqual(metadata)
  })

  it('gleicht bei mehreren Dateien je ID jede Änderung vollständig ab und liest nur eindeutige Dateien', async () => {
    const { index, update } = await watched()
    const other = resolve(claudeDir, 'projects', 'anderes', 'abc.jsonl')
    update(['projekt', 'abc.jsonl'], transcript, false, stats(10))
    const ambiguous = { kind: 'ambiguous', sessionId: sid('abc') }
    expect(update(['anderes', 'abc.jsonl'], other, false, stats(30))).toEqual(ambiguous)
    expect(update(['projekt', 'abc.jsonl'], transcript, false, stats(20))).toEqual(ambiguous)
    expect(index.modifiedAt(sid('abc'))).toBeUndefined()
    expect(update(['projekt', 'abc', 'archived.json'], transcript + '.mark', false, stats(1))).toEqual(ambiguous)
    expect(update(['anderes', 'abc.jsonl'], other, true)).toEqual(ambiguous)
    expect(index.modifiedAt(sid('abc'))).toBe(20)
    await index.summaryOf(sid('abc'))
    expect(readTranscriptSummary).toHaveBeenCalledWith(transcript)
    expect(update(['projekt', 'abc.jsonl'], transcript, true)).toEqual({ kind: 'removed', sessionId: sid('abc') })
    expect(index.modifiedAt(sid('abc'))).toBeUndefined()
    await expect(index.historyOf(sid('abc'))).resolves.toEqual({ reason: 'missing' })
    expect(readHistoryFile).not.toHaveBeenCalled()
  })

  it('liest die Zusammenfassung nach jeder Änderung neu', async () => {
    const { index, update } = await watched()
    update(['projekt', 'abc.jsonl'], transcript, false, stats(10))
    await index.summaryOf(sid('abc'))
    await index.summaryOf(sid('abc'))
    expect(readTranscriptSummary).toHaveBeenCalledOnce()
    update(['projekt', 'abc.jsonl'], transcript, false, stats(20))
    await index.summaryOf(sid('abc'))
    expect(readTranscriptSummary).toHaveBeenCalledTimes(2)
  })

  it('frisch gelesen auch ohne Meldung des Wächters, danach gilt der neue Stand (N11)', async () => {
    const { index, update } = await watched()
    update(['projekt', 'abc.jsonl'], transcript, false, stats(10))
    await index.summaryOf(sid('abc'))
    vi.mocked(readTranscriptSummary).mockResolvedValue({ lastTurnInterrupted: true })
    expect(await index.summaryOf(sid('abc'))).toEqual({})
    expect(await index.summaryOf(sid('abc'), { fresh: true })).toEqual({ lastTurnInterrupted: true })
    expect(await index.summaryOf(sid('abc'))).toEqual({ lastTurnInterrupted: true })
    expect(readTranscriptSummary).toHaveBeenCalledTimes(2)
  })

  it('meldet Archiv-Marke und Dateien der Subagents', async () => {
    const { update } = await watched()
    const mark = resolve(claudeDir, 'projects', 'projekt', 'abc', 'archived.json')
    const meta = resolve(claudeDir, 'projects', 'projekt', 'abc', 'subagents', 'agent-x.meta.json')
    const parts = ['projekt', 'abc', 'subagents', 'agent-x.meta.json']
    expect(update(['projekt', 'abc', 'archived.json'], mark, false, stats(1))).toEqual({
      kind: 'archive',
      sessionId: sid('abc')
    })
    expect(update(['projekt', 'abc', 'archived.json'], mark, true)).toEqual({ kind: 'archive', sessionId: sid('abc') })
    expect(update(parts, meta, true)).toBe(false)
    expect(update(parts, meta, false, stats(1))).toEqual({ kind: 'subagents', sessionId: sid('abc') })
    expect(update(parts, meta, false, stats(2))).toEqual({ kind: 'subagents', sessionId: sid('abc') })
    expect(update(parts, meta, true)).toEqual({ kind: 'subagents', sessionId: sid('abc') })
    expect(update(parts, meta, true)).toBe(false)
  })
})

it('liest den Verlauf neu, wenn sich die Datei geändert hat, bevor der Wächter es meldet (testing/27)', async () => {
  const root = mkdtempSync(join(tmpdir(), 'minimap-transcripts-'))
  try {
    mkdirSync(join(root, 'projects', 'p'), { recursive: true })
    const file = join(root, 'projects', 'p', 'abc.jsonl')
    let update!: (parts: string[], file: string, removed: boolean, stats?: Stats) => unknown
    vi.mocked(watchFolder).mockImplementation(async (_root, folder) => {
      update = folder.update
      return closed
    })
    readHistoryFile.mockReset().mockResolvedValue({ value: [] })
    vi.mocked(followHistory).mockReturnValue(readHistoryFile)
    const index = await watchTranscripts(
      root,
      vi.fn(),
      { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
      fakeFileWatcher()
    )
    writeFileSync(file, 'alt\n')
    update(['p', 'abc.jsonl'], file, false, { dev: 1, ino: 1, size: 4, mtimeMs: 1 } as Stats)
    await index.historyOf(sid('abc'))
    await index.historyOf(sid('abc'))
    expect(readHistoryFile).toHaveBeenCalledOnce()

    // Neu geschrieben; die Meldung des Wächters steht noch aus (unter macOS spürbar später).
    writeFileSync(file, 'neu und länger\n')
    await index.historyOf(sid('abc'))
    expect(readHistoryFile).toHaveBeenCalledTimes(2)
    await index.historyOf(sid('abc'))
    expect(readHistoryFile).toHaveBeenCalledTimes(2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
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
      return closed
    })
    const index = await watchTranscripts(
      root,
      vi.fn(),
      { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
      fakeFileWatcher()
    )
    const parts = ['p', 'kind.jsonl']

    writeFileSync(file, derived('eltern-alt'))
    update(parts, file, false, stats(1, 7, 100))
    expect(await index.launchedFrom(sids('kind'))).toBe('eltern-alt')

    // Gleiche Datei, nur gewachsen: Die erste Zeile bleibt, der Stand aus dem Speicher gilt.
    writeFileSync(file, derived('eltern-neu'))
    update(parts, file, false, stats(1, 7, 200))
    expect(await index.launchedFrom(sids('kind'))).toBe('eltern-alt')

    // Ersetzt (andere Datei-ID): Nun gilt die neue erste Zeile.
    update(parts, file, false, stats(1, 8, 300))
    expect(await index.launchedFrom(sids('kind'))).toBe('eltern-neu')

    // Gekürzt bei gleicher Datei-ID.
    writeFileSync(file, derived('eltern-kurz'))
    update(parts, file, false, stats(1, 8, 50))
    expect(await index.launchedFrom(sids('kind'))).toBe('eltern-kurz')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
