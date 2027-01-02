import { absolutePath } from '@src/shared/brands'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TextSearchChunk } from '@src/shared/text-search'
import { CHUNK_MS, createTextSearches } from '@src/main/explorer/text-search'
import { fakeTextSearch, lineMatch, type FakeTextSearch } from '@tests/fakes/text-search'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

const subscriber = {}
const emit = (chunk: TextSearchChunk) => chunks.push(chunk)
const searches = (textSearch: Parameters<typeof createTextSearches>[0]['textSearch']) =>
  createTextSearches({ files: environmentFiles, log, textSearch }, limits)(root)
const owner = { kind: 'owner' } as const
const log = { error: vi.fn(), info: vi.fn() }
const root = absolutePath('/ordner')
const limits = { perFile: 20, total: 3, lineLength: 300 } as const

let port: FakeTextSearch
let chunks: TextSearchChunk[]
let service: ReturnType<typeof searches>

beforeEach(() => {
  vi.useFakeTimers()
  port = fakeTextSearch()
  chunks = []
  service = searches(port)
})

afterEach(() => {
  service.dispose?.()
  vi.useRealTimers()
})

const match = (line: number) => lineMatch('src/a.ts', line, 'die Suche', 'suche')

describe('Textsuche je Abonnent (suche/06)', () => {
  it('bündelt Treffer und schickt sie spätestens nach kurzer Zeit, das letzte Stück hat done', async () => {
    service.for(owner).start(subscriber, { searchId: 4, query: 'suche' }, emit)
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
    service.for(owner).start(subscriber, { searchId: 1, query: 'suche' }, emit)
    port.runs[0]!.emit(match(1), match(2), match(3), match(4))
    await vi.runAllTimersAsync()
    expect(port.runs[0]!.run.signal.aborted).toBe(true)
    expect(chunks.flatMap(({ matches }) => matches)).toHaveLength(3)
    expect(chunks.at(-1)).toMatchObject({ searchId: 1, done: true, truncated: true })
  })

  it('eine neue Suche bricht die alte ab; die alte meldet nichts mehr', async () => {
    service.for(owner).start(subscriber, { searchId: 1, query: 'su' }, emit)
    service.for(owner).start(subscriber, { searchId: 2, query: 'suche' }, emit)
    expect(port.runs[0]!.run.signal.aborted).toBe(true)
    port.runs[1]!.emit(match(5))
    port.runs[1]!.end()
    await vi.runAllTimersAsync()
    expect(chunks.map(({ searchId }) => searchId)).toEqual([2])
    expect(chunks[0]).toMatchObject({ matches: [match(5)], done: true })
  })

  it('ein alter Abbruch trifft weder die neue Suche noch einen anderen Abonnenten', async () => {
    const input = { searchId: 1, query: 'suche' }
    const old = service.for(owner).start(subscriber, input, emit)
    service.for(owner).start({}, input, emit)
    service.for(owner).start(subscriber, { ...input, searchId: 2 }, emit)
    old.dispose()
    for (const run of port.runs) run.end()
    await vi.runAllTimersAsync()
    expect(chunks.map(({ searchId }) => searchId)).toEqual([1, 2])
  })

  it('Stopp und das Ende der Umgebung brechen ab, ohne ein Stück', async () => {
    service.for(owner).start(subscriber, { searchId: 1, query: 'suche' }, emit).dispose()
    service.for(owner).start(subscriber, { searchId: 2, query: 'suche' }, emit)
    port.runs[1]!.emit(match(2))
    service.dispose?.()
    expect(vi.getTimerCount()).toBe(0)
    service.for(owner).start({}, { searchId: 3, query: 'suche' }, emit)
    await vi.runAllTimersAsync()
    expect(port.runs.map(({ run }) => run.signal.aborted)).toEqual([true, true])
    expect(chunks).toEqual([])
  })

  it('gibt den Grund weiter, wenn ripgrep fehlt oder scheitert', async () => {
    service.for(owner).start(subscriber, { searchId: 1, query: 'suche' }, emit)
    port.runs[0]!.end({ reason: 'rg-missing' })
    await vi.runAllTimersAsync()
    expect(chunks).toEqual([{ searchId: 1, matches: [], done: true, truncated: false, failure: 'rg-missing' }])
  })

  it('ein Fehler des Adapters endet mit failed und steht im Protokoll', async () => {
    const failing = { search: () => Promise.reject(new Error('kaputt')) }
    service = searches(failing)
    service.for(owner).start(subscriber, { searchId: 1, query: 'suche' }, emit)
    await vi.runAllTimersAsync()
    expect(chunks).toEqual([{ searchId: 1, matches: [], done: true, truncated: false, failure: 'failed' }])
    expect(log.error).toHaveBeenCalledWith('Textsuche in /ordner', expect.any(Error))
  })
})

it('beendet bei einem Fehler während der Ausgabe auch die noch laufende Suche', async () => {
  service.for(owner).start(subscriber, { searchId: 7, query: 'suche' }, (chunk) => {
    if (!chunk.done) throw new Error('Ausgabe fehlgeschlagen')
    emit(chunk)
  })
  port.runs[0]!.emit(match(1))
  await vi.advanceTimersByTimeAsync(CHUNK_MS)
  expect(port.runs[0]!.run.signal.aborted).toBe(true)
  expect(chunks).toEqual([{ searchId: 7, matches: [], done: true, truncated: false, failure: 'failed' }])
})
