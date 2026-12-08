import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { createAppData } from '../adapters/app-data'
import type { Session } from '../../shared/session'
import type { TranscriptIndex } from '../ports/claude-data'
import { createStartedFromScanner, createStartedFromStore, matchStarts, withStartedFrom } from './started-from'

/** Der Pfad einer Datei in einem neuen Ordner. */
const inTempFolder = () => {
  const dir = mkdtempSync(join(tmpdir(), 'minimap-scan-'))
  return (name: string) => join(dir, name)
}

const parentId = 'aaaaaaaa-0000-4000-8000-000000000001'
const childId = 'b2818665-0000-4000-8000-000000000002'
const start = { attachId: 'b2818665', commandAt: 1_000_000, resultAt: 1_010_000 }
const child = (createdAt?: number) => ({ id: childId, ids: [{ id: childId, createdAt }] })
const parent = { id: parentId, ids: [{ id: parentId }] }

describe('Zuordnung der Starts zu Sessions', () => {
  it('ordnet die Session mit passender ID der startenden zu', () => {
    expect(matchStarts([{ id: parentId, starts: [start] }], [parent, child()])).toEqual({ [childId]: parentId })
  })

  it('erkennt die Session auch an einer früheren ID (nach /bg)', () => {
    const renamed = { id: 'ffffffff-0000-4000-8000-000000000009', ids: [{ id: 'ffffffff-0000-4000-8000-000000000009' }, { id: childId }] }
    expect(matchStarts([{ id: parentId, starts: [start] }], [parent, renamed])).toEqual({ [renamed.id]: parentId })
  })

  it('verlangt, dass die Session im Zeitfenster um den Aufruf entstand', () => {
    const starts = [{ id: parentId, starts: [start] }]
    expect(matchStarts(starts, [child(start.commandAt - 10_000)])).toEqual({ [childId]: parentId })
    expect(matchStarts(starts, [child(start.commandAt - 10_001)])).toEqual({})
    expect(matchStarts(starts, [child(start.resultAt + 60_000)])).toEqual({ [childId]: parentId })
    expect(matchStarts(starts, [child(start.resultAt + 60_001)])).toEqual({})
  })

  it('nimmt bei verschachtelten Aufrufen die innere Session, die zuletzt aufrief', () => {
    // Die äußere ruft `claude -p '… claude --bg …'` auf, die innere führt `claude --bg` aus.
    const outerId = 'eeeeeeee-0000-4000-8000-000000000005'
    const outer = { id: outerId, starts: [{ ...start, commandAt: start.commandAt - 20_000, resultAt: start.resultAt + 5_000 }] }
    const inner = { id: parentId, starts: [start] }
    const candidates = [parent, { id: outerId, ids: [{ id: outerId }] }, child(start.commandAt + 1_000)]
    expect(matchStarts([outer, inner], candidates)).toEqual({ [childId]: parentId })
    expect(matchStarts([inner, outer], candidates)).toEqual({ [childId]: parentId })
  })

  it('macht keine Session zu ihrer eigenen Elternsession', () => {
    expect(matchStarts([{ id: childId, starts: [start] }], [child()])).toEqual({})
  })

  it('lässt bei gleichem Zeitpunkt die erste Elternsession gelten, auch ohne Zeitpunkte', () => {
    const otherId = 'cccccccc-0000-4000-8000-000000000003'
    const other = { id: otherId, ids: [{ id: otherId }] }
    const first = { id: parentId, starts: [start] }
    const second = { id: otherId, starts: [start] }
    expect(matchStarts([first, second], [parent, other, child()])).toEqual({ [childId]: parentId })
    expect(matchStarts([second, first], [parent, other, child()])).toEqual({ [childId]: otherId })
    const untimed = { attachId: start.attachId }
    expect(matchStarts([{ id: otherId, starts: [untimed] }, { id: parentId, starts: [untimed] }], [child()])).toEqual({ [childId]: otherId })
  })

  it('nimmt ohne Aufruf den Zeitpunkt der Antwort', () => {
    const otherId = 'cccccccc-0000-4000-8000-000000000003'
    const answered = { id: otherId, starts: [{ attachId: start.attachId, resultAt: start.commandAt + 1 }] }
    expect(matchStarts([{ id: parentId, starts: [start] }, answered], [child()])).toEqual({ [childId]: otherId })
    const silent = { id: otherId, starts: [{ attachId: start.attachId }] }
    expect(matchStarts([silent, { id: parentId, starts: [start] }], [child()])).toEqual({ [childId]: parentId })
  })

  it('ordnet mehrere Kinder aus mehreren Starts einer Session zu', () => {
    const secondId = 'd0d0d0d0-0000-4000-8000-000000000004'
    const second = { id: secondId, ids: [{ id: secondId }] }
    const starts = [start, { ...start, attachId: 'd0d0d0d0' }]
    expect(matchStarts([{ id: parentId, starts }], [parent, child(), second])).toEqual({ [childId]: parentId, [secondId]: parentId })
  })
})

function session(id: string, replaces?: string[]): Session {
  return { id, cwd: '/p', lastActivity: 0, archived: false, replaces }
}

describe('startedFrom an den Sessions', () => {
  it('setzt es nur, wenn die Elternsession in der Liste steht, auch unter früherer ID', () => {
    const pairs = { [childId]: parentId, 'x-ohne-eltern': 'fehlt' }
    const sessions = [session('p-neu', [parentId]), session(childId), session('x-ohne-eltern')]
    const [first, second, third] = withStartedFrom(sessions, pairs)
    expect(first!.startedFrom).toBeUndefined()
    expect(second!.startedFrom).toBe('p-neu')
    expect(third!.startedFrom).toBeUndefined()
  })
})

describe('Speicher der Paare', () => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-started-from-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  /** Ein eigener Ordner je Fall: Die Datei heißt immer `started-from.json`. */
  const profile = (name: string): string => {
    const dir = join(folder, name)
    mkdirSync(dir)
    return dir
  }
  const dataIn = (dir: string) => createAppData((name) => join(dir, name))

  it('beginnt leer ohne Datei und bei kaputter Datei', () => {
    expect(createStartedFromStore(dataIn(profile('fehlt'))).pairs()).toEqual({})
    const broken = profile('kaputt')
    writeFileSync(join(broken, 'started-from.json'), '{nicht json')
    expect(createStartedFromStore(dataIn(broken)).pairs()).toEqual({})
  })

  it('schreibt nur, wenn etwas Neues dazukommt, und liest es wieder', () => {
    const dir = profile('paare')
    const file = join(dir, 'started-from.json')
    const store = createStartedFromStore(dataIn(dir))
    expect(store.add({})).toBe(false)
    expect(store.add({ a: 'p' })).toBe(true)
    const written = readFileSync(file, 'utf8')
    expect(store.add({ a: 'p' })).toBe(false)
    expect(readFileSync(file, 'utf8')).toBe(written)
    expect(createStartedFromStore(dataIn(dir)).pairs()).toEqual({ a: 'p' })
  })

  it('behält höchstens so viele Paare und lässt die ältesten fallen', () => {
    const store = createStartedFromStore(dataIn(profile('viele')), 2)
    store.add({ a: 'p' })
    store.add({ b: 'p', c: 'p' })
    expect(Object.keys(store.pairs())).toEqual(['b', 'c'])
  })

  it('zählt ein geändertes Paar als neu und kürzt es nicht zuerst weg', () => {
    const store = createStartedFromStore(dataIn(profile('geaendert')), 2)
    store.add({ a: 'p', b: 'p' })
    store.add({ a: 'q', c: 'p' })
    expect(store.pairs()).toEqual({ a: 'q', c: 'p' })
  })

  it('überschreibt eine Datei nicht, die nur gerade nicht lesbar ist', () => {
    // Ein Ordner statt der Datei: Lesen schlägt mit EISDIR fehl, nicht mit ENOENT.
    const dir = profile('ordner')
    mkdirSync(join(dir, 'started-from.json'))
    const store = createStartedFromStore(dataIn(dir))
    expect(store.pairs()).toEqual({})
    expect(store.add({ a: 'p' })).toBe(false)
  })

  it('merkt ein Paar erst, wenn das Schreiben gelang, und versucht es erneut', () => {
    const blocker = join(folder, 'datei')
    const store = createStartedFromStore(dataIn(join(blocker, 'unten')))
    // Erst lesen (es gibt noch nichts), dann das Schreiben sperren: Eine Datei steht,
    // wo der Ordner hin müsste. Vorher gesperrt, schlüge unter macOS und Linux schon
    // das Lesen fehl (ENOTDIR statt ENOENT), und add schriebe gar nicht erst.
    expect(store.pairs()).toEqual({})
    writeFileSync(blocker, '')
    expect(() => store.add({ a: 'p' })).toThrow()
    expect(store.pairs()).toEqual({})
    rmSync(blocker)
    expect(store.add({ a: 'p' })).toBe(true)
  })
})

describe('Suche im Hintergrund', () => {
  it('findet Paare, speichert sie und meldet es einmal', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    const found = vi.fn()
    const transcripts = {
      startedSessionsOf: async (ids: string[]) => (ids.includes(parentId) ? [start] : []),
      launchedFrom: async () => undefined
    } as unknown as TranscriptIndex
    const scanner = createStartedFromScanner(store, found, vi.fn())
    const candidates = [parent, child()]

    scanner.request(candidates, transcripts)
    await vi.waitFor(() => expect(found).toHaveBeenCalledTimes(1))
    scanner.request(candidates, transcripts)
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(store.pairs()).toEqual({ [childId]: parentId })
    expect(found).toHaveBeenCalledTimes(1)
  })

  it('verliert keine Anfrage eines anderen Ordners, während eine Suche läuft', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    const waiting: (() => void)[] = []
    const release = (): void => waiting.forEach((resolve) => resolve())
    const slow = {
      startedSessionsOf: (ids: string[]) => new Promise((resolve) => {
        waiting.push(() => resolve(ids.includes(parentId) ? [start] : []))
      }),
      launchedFrom: async () => undefined
    } as unknown as TranscriptIndex
    const otherParent = 'cccccccc-0000-4000-8000-000000000003'
    const otherChild = 'dddddddd-0000-4000-8000-000000000004'
    const otherStart = { ...start, attachId: 'dddddddd' }
    const index = (parentOf: string, found: typeof start) => ({
      startedSessionsOf: async (ids: string[]) => (ids.includes(parentOf) ? [found] : []),
      launchedFrom: async () => undefined
    }) as unknown as TranscriptIndex
    const scanner = createStartedFromScanner(store, vi.fn(), vi.fn())
    scanner.request([parent, child()], slow)
    // Zwei weitere Ordner melden sich, solange die erste Suche wartet.
    scanner.request([{ id: otherParent, ids: [{ id: otherParent }] }, { id: otherChild, ids: [{ id: otherChild }] }], index(otherParent, otherStart))
    scanner.request([parent, child()], index('niemand', start))
    await vi.waitFor(() => expect(waiting).toHaveLength(2))
    release()
    await vi.waitFor(() => expect(store.pairs()).toEqual({ [childId]: parentId, [otherChild]: otherParent }))
  })

  it('nimmt den Vermerk von Claude Code (derived-from) vor dem Schluss aus backgrounded', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    const desktopParent = 'ffffffff-0000-4000-8000-000000000006'
    const launchedChild = '12345678-0000-4000-8000-000000000007'
    const transcripts = {
      startedSessionsOf: async (ids: string[]) => (ids.includes(parentId) ? [start] : []),
      launchedFrom: async (ids: string[]) => (ids.includes(childId) || ids.includes(launchedChild) ? desktopParent : undefined)
    } as unknown as TranscriptIndex
    const scanner = createStartedFromScanner(store, vi.fn(), vi.fn())
    scanner.request([parent, child(), { id: launchedChild, ids: [{ id: launchedChild }] }], transcripts)
    await vi.waitFor(() => expect(store.pairs()).toEqual({ [childId]: desktopParent, [launchedChild]: desktopParent }))
  })

  it('ersetzt ein früher aus backgrounded gemerktes Paar, sobald derived-from etwas anderes nennt', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    store.add({ [childId]: parentId })
    const desktopParent = 'ffffffff-0000-4000-8000-000000000006'
    const transcripts = {
      startedSessionsOf: async () => [],
      launchedFrom: async (ids: string[]) => (ids.includes(childId) ? desktopParent : undefined)
    } as unknown as TranscriptIndex
    const found = vi.fn()
    createStartedFromScanner(store, found, vi.fn()).request([child()], transcripts)
    await vi.waitFor(() => expect(found).toHaveBeenCalledTimes(1))
    expect(store.pairs()).toEqual({ [childId]: desktopParent })
  })

  it('meldet einen Fehler der Suche und läuft danach weiter', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    const onError = vi.fn()
    const broken = { startedSessionsOf: async () => { throw new Error('kaputt') }, launchedFrom: async () => undefined } as unknown as TranscriptIndex
    const working = { startedSessionsOf: async () => [start], launchedFrom: async () => undefined } as unknown as TranscriptIndex
    const scanner = createStartedFromScanner(store, vi.fn(), onError)
    scanner.request([parent, child()], broken)
    scanner.request([parent, child()], working)
    await vi.waitFor(() => expect(store.pairs()).toEqual({ [childId]: parentId }))
    expect(onError).toHaveBeenCalledTimes(1)
  })
})
