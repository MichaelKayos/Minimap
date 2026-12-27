import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import type { TranscriptIndex } from '@src/main/ports/claude-data'
import { createStartedFromScanner } from '@src/main/sessions/started-from'
import { createStartedFromStore, pairsFrom } from '@src/main/adapters/app-data/started-from'
import { fakeTranscriptIndex } from '@tests/fakes/claude-data'
import { sid } from '@tests/fakes/session-id'

/** Ein Index ohne Transkripte, mit dem, was der Fall braucht. */
const indexWith = (parts: Partial<TranscriptIndex>): TranscriptIndex => ({ ...fakeTranscriptIndex(), ...parts })

/** Der Pfad einer Datei in einem neuen Ordner. */
const inTempFolder = () => {
  const dir = mkdtempSync(join(tmpdir(), 'minimap-scan-'))
  return (name: string) => join(dir, name)
}

const parentId = sid('aaaaaaaa-0000-4000-8000-000000000001')
const childId = sid('b2818665-0000-4000-8000-000000000002')
const start = { attachId: 'b2818665', commandAt: 1_000_000, resultAt: 1_010_000 }
const child = (createdAt?: number) => ({ id: childId, ids: [{ id: childId, createdAt }] })
const parent = { id: parentId, ids: [{ id: parentId }] }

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

  it('liest gespeicherte Paare mit Schema: kein Objekt gilt als leer, ein Wert ohne ID fällt weg', () => {
    for (const stored of [undefined, null, 'text', 3, ['p']]) expect(pairsFrom(stored)).toEqual({})
    expect(pairsFrom({ a: 'p', b: 7, c: '', d: { id: 'p' } })).toEqual({ a: 'p' })
  })

  it('schreibt nur, wenn etwas Neues dazukommt, und liest es wieder', () => {
    const dir = profile('paare')
    const file = join(dir, 'started-from.json')
    const store = createStartedFromStore(dataIn(dir))
    expect(store.add({})).toBe(false)
    expect(store.add({ a: sid('p') })).toBe(true)
    const written = readFileSync(file, 'utf8')
    expect(store.add({ a: sid('p') })).toBe(false)
    expect(readFileSync(file, 'utf8')).toBe(written)
    expect(createStartedFromStore(dataIn(dir)).pairs()).toEqual({ a: 'p' })
  })

  it('behält höchstens so viele Paare und lässt die ältesten fallen', () => {
    const store = createStartedFromStore(dataIn(profile('viele')), 2)
    store.add({ a: sid('p') })
    store.add({ b: sid('p'), c: sid('p') })
    expect(Object.keys(store.pairs())).toEqual(['b', 'c'])
  })

  it('zählt ein geändertes Paar als neu und kürzt es nicht zuerst weg', () => {
    const store = createStartedFromStore(dataIn(profile('geaendert')), 2)
    store.add({ a: sid('p'), b: sid('p') })
    store.add({ a: sid('q'), c: sid('p') })
    expect(store.pairs()).toEqual({ a: 'q', c: 'p' })
  })

  it('überschreibt eine Datei nicht, die nur gerade nicht lesbar ist', () => {
    // Ein Ordner statt der Datei: Lesen schlägt mit EISDIR fehl, nicht mit ENOENT.
    const dir = profile('ordner')
    mkdirSync(join(dir, 'started-from.json'))
    const store = createStartedFromStore(dataIn(dir))
    expect(store.pairs()).toEqual({})
    expect(store.add({ a: sid('p') })).toBe(false)
  })

  it('merkt ein Paar erst, wenn das Schreiben gelang, und versucht es erneut', () => {
    const blocker = join(folder, 'datei')
    const store = createStartedFromStore(dataIn(join(blocker, 'unten')))
    // Erst lesen (es gibt noch nichts), dann das Schreiben sperren: Eine Datei steht,
    // wo der Ordner hin müsste. Vorher gesperrt, schlüge unter macOS und Linux schon
    // das Lesen fehl (ENOTDIR statt ENOENT), und add schriebe gar nicht erst.
    expect(store.pairs()).toEqual({})
    writeFileSync(blocker, '')
    expect(store.add({ a: sid('p') })).toEqual({ reason: 'storage' })
    expect(store.pairs()).toEqual({})
    rmSync(blocker)
    expect(store.add({ a: sid('p') })).toBe(true)
  })
})

describe('Suche im Hintergrund', () => {
  it('findet Paare, speichert sie und meldet es einmal', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    const found = vi.fn()
    const transcripts = indexWith({
      startedSessionsOf: async (ids: string[]) => (ids.includes(parentId) ? [start] : []),
      launchedFrom: async () => undefined
    })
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
    const slow = indexWith({
      startedSessionsOf: (ids: string[]) =>
        new Promise((resolve) => {
          waiting.push(() => resolve(ids.includes(parentId) ? [start] : []))
        }),
      launchedFrom: async () => undefined
    })
    const otherParent = sid('cccccccc-0000-4000-8000-000000000003')
    const otherChild = sid('dddddddd-0000-4000-8000-000000000004')
    const otherStart = { ...start, attachId: 'dddddddd' }
    const index = (parentOf: string, found: typeof start) =>
      indexWith({
        startedSessionsOf: async (ids: string[]) => (ids.includes(parentOf) ? [found] : []),
        launchedFrom: async () => undefined
      })
    const scanner = createStartedFromScanner(store, vi.fn(), vi.fn())
    scanner.request([parent, child()], slow)
    // Zwei weitere Ordner melden sich, solange die erste Suche wartet.
    scanner.request(
      [
        { id: otherParent, ids: [{ id: otherParent }] },
        { id: otherChild, ids: [{ id: otherChild }] }
      ],
      index(otherParent, otherStart)
    )
    scanner.request([parent, child()], index('niemand', start))
    await vi.waitFor(() => expect(waiting).toHaveLength(2))
    release()
    await vi.waitFor(() => expect(store.pairs()).toEqual({ [childId]: parentId, [otherChild]: otherParent }))
  })

  it('nimmt den Vermerk von Claude Code (derived-from) vor dem Schluss aus backgrounded', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    const desktopParent = sid('ffffffff-0000-4000-8000-000000000006')
    const launchedChild = sid('12345678-0000-4000-8000-000000000007')
    const transcripts = indexWith({
      startedSessionsOf: async (ids: string[]) => (ids.includes(parentId) ? [start] : []),
      launchedFrom: async (ids: string[]) =>
        ids.includes(childId) || ids.includes(launchedChild) ? desktopParent : undefined
    })
    const scanner = createStartedFromScanner(store, vi.fn(), vi.fn())
    scanner.request([parent, child(), { id: launchedChild, ids: [{ id: launchedChild }] }], transcripts)
    await vi.waitFor(() => expect(store.pairs()).toEqual({ [childId]: desktopParent, [launchedChild]: desktopParent }))
  })

  it('ersetzt ein früher aus backgrounded gemerktes Paar, sobald derived-from etwas anderes nennt', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    store.add({ [childId]: parentId })
    const desktopParent = sid('ffffffff-0000-4000-8000-000000000006')
    const transcripts = indexWith({
      startedSessionsOf: async () => [],
      launchedFrom: async (ids: string[]) => (ids.includes(childId) ? desktopParent : undefined)
    })
    const found = vi.fn()
    createStartedFromScanner(store, found, vi.fn()).request([child()], transcripts)
    await vi.waitFor(() => expect(found).toHaveBeenCalledTimes(1))
    expect(store.pairs()).toEqual({ [childId]: desktopParent })
  })

  it('meldet einen Fehler der Suche und läuft danach weiter', async () => {
    const store = createStartedFromStore(createAppData(inTempFolder()))
    const onError = vi.fn()
    const broken = indexWith({
      startedSessionsOf: async () => {
        throw new Error('kaputt')
      },
      launchedFrom: async () => undefined
    })
    const working = indexWith({
      startedSessionsOf: async () => [start],
      launchedFrom: async () => undefined
    })
    const scanner = createStartedFromScanner(store, vi.fn(), onError)
    scanner.request([parent, child()], broken)
    scanner.request([parent, child()], working)
    await vi.waitFor(() => expect(store.pairs()).toEqual({ [childId]: parentId }))
    expect(onError).toHaveBeenCalledTimes(1)
  })
})
