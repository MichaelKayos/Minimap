import { absolutePath } from '@src/shared/brands'
import type { WindowConnection } from '@src/main/ports/connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TextSearchChunk } from '@src/shared/text-search'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { CHUNK_MS, createTextSearch } from '@src/main/explorer/text-search'
import { fakeTextSearch, lineMatch, type FakeTextSearch } from '@tests/fakes/text-search'

const scopes = createConnectionScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }
const root = absolutePath('/ordner')
const limits = { perFile: 20, total: 3, lineLength: 300 } as const

let port: FakeTextSearch
let chunks: TextSearchChunk[]
let contents: WindowConnection

beforeEach(() => {
  vi.useFakeTimers()
  port = fakeTextSearch()
  chunks = []
  contents = {
    isClosed: () => false,
    send: (_channel: string, chunk: TextSearchChunk) => chunks.push(chunk)
  } as unknown as WindowConnection
})

afterEach(() => {
  scopes.endScopeOf(contents)
  vi.useRealTimers()
})

const match = (line: number) => lineMatch('src/a.ts', line, 'die Suche', 'suche')

describe('Textsuche je Fenster (suche/06)', () => {
  it('bündelt Treffer und schickt sie spätestens nach kurzer Zeit, das letzte Stück hat done', async () => {
    const { startTextSearch } = createTextSearch(port, limits)
    startTextSearch(root, { searchId: 4, query: 'suche' }, contents, scopes.scopeOf, log)
    expect(port.runs[0]!.run).toMatchObject({ root, query: 'suche', perFile: 20, lineLength: 300 })
    port.runs[0]!.emit(match(1))
    port.runs[0]!.emit(match(2))
    expect(chunks).toEqual([])
    await vi.advanceTimersByTimeAsync(CHUNK_MS)
    expect(chunks).toEqual([{ searchId: 4, matches: [match(1), match(2)], done: false, truncated: false }])
    port.runs[0]!.end()
    await vi.runAllTimersAsync()
    expect(chunks.at(-1)).toEqual({ searchId: 4, matches: [], done: true, truncated: false })
  })

  it('endet nach der Höchstzahl gekürzt und bricht ripgrep ab', async () => {
    const { startTextSearch } = createTextSearch(port, limits)
    startTextSearch(root, { searchId: 1, query: 'suche' }, contents, scopes.scopeOf, log)
    port.runs[0]!.emit(match(1), match(2), match(3), match(4))
    await vi.runAllTimersAsync()
    expect(port.runs[0]!.run.signal.aborted).toBe(true)
    expect(chunks.flatMap(({ matches }) => matches)).toHaveLength(3)
    expect(chunks.at(-1)).toMatchObject({ searchId: 1, done: true, truncated: true })
  })

  it('eine neue Suche bricht die alte ab; die alte meldet nichts mehr', async () => {
    const { startTextSearch } = createTextSearch(port, limits)
    startTextSearch(root, { searchId: 1, query: 'su' }, contents, scopes.scopeOf, log)
    startTextSearch(root, { searchId: 2, query: 'suche' }, contents, scopes.scopeOf, log)
    expect(port.runs[0]!.run.signal.aborted).toBe(true)
    port.runs[1]!.emit(match(5))
    port.runs[1]!.end()
    await vi.runAllTimersAsync()
    expect(chunks.map(({ searchId }) => searchId)).toEqual([2])
    expect(chunks[0]).toMatchObject({ matches: [match(5)], done: true })
  })

  it('Stopp und das Ende des Fensters brechen ab, ohne ein Stück', async () => {
    const { startTextSearch, stopTextSearch } = createTextSearch(port, limits)
    startTextSearch(root, { searchId: 1, query: 'suche' }, contents, scopes.scopeOf, log)
    stopTextSearch(contents, scopes.scopeOf)
    startTextSearch(root, { searchId: 2, query: 'suche' }, contents, scopes.scopeOf, log)
    scopes.endScopeOf(contents)
    await vi.runAllTimersAsync()
    expect(port.runs.map(({ run }) => run.signal.aborted)).toEqual([true, true])
    expect(chunks).toEqual([])
  })

  it('gibt den Grund weiter, wenn ripgrep fehlt oder scheitert', async () => {
    const { startTextSearch } = createTextSearch(port, limits)
    startTextSearch(root, { searchId: 1, query: 'suche' }, contents, scopes.scopeOf, log)
    port.runs[0]!.end({ reason: 'rg-missing' })
    await vi.runAllTimersAsync()
    expect(chunks).toEqual([{ searchId: 1, matches: [], done: true, truncated: false, failure: 'rg-missing' }])
  })

  it('ein Fehler des Adapters endet mit failed und steht im Protokoll', async () => {
    const failing = { search: () => Promise.reject(new Error('kaputt')) }
    const { startTextSearch } = createTextSearch(failing, limits)
    startTextSearch(root, { searchId: 1, query: 'suche' }, contents, scopes.scopeOf, log)
    await vi.runAllTimersAsync()
    expect(chunks).toEqual([{ searchId: 1, matches: [], done: true, truncated: false, failure: 'failed' }])
    expect(log.error).toHaveBeenCalledWith('Textsuche in /ordner', expect.any(Error))
  })
})
