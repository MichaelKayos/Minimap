import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../shared/session'
import type { TranscriptIndex } from '../ports/claude-data'
import { createStartedFromScanner, createStartedFromStore, matchStarts, withStartedFrom } from './started-from'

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

  it('macht keine Session zu ihrer eigenen Elternsession', () => {
    expect(matchStarts([{ id: childId, starts: [start] }], [child()])).toEqual({})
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

  it('beginnt leer ohne Datei und bei kaputter Datei', () => {
    expect(createStartedFromStore(join(folder, 'fehlt.json')).pairs()).toEqual({})
    const broken = join(folder, 'kaputt.json')
    writeFileSync(broken, '{nicht json')
    expect(createStartedFromStore(broken).pairs()).toEqual({})
  })

  it('schreibt nur, wenn etwas Neues dazukommt, und liest es wieder', () => {
    const file = join(folder, 'paare.json')
    const store = createStartedFromStore(file)
    expect(store.add({})).toBe(false)
    expect(store.add({ a: 'p' })).toBe(true)
    const written = readFileSync(file, 'utf8')
    expect(store.add({ a: 'p' })).toBe(false)
    expect(readFileSync(file, 'utf8')).toBe(written)
    expect(createStartedFromStore(file).pairs()).toEqual({ a: 'p' })
  })

  it('behält höchstens so viele Paare und lässt die ältesten fallen', () => {
    const store = createStartedFromStore(join(folder, 'viele.json'), 2)
    store.add({ a: 'p' })
    store.add({ b: 'p', c: 'p' })
    expect(Object.keys(store.pairs())).toEqual(['b', 'c'])
  })
})

describe('Suche im Hintergrund', () => {
  it('findet Paare, speichert sie und meldet es einmal', async () => {
    const store = createStartedFromStore(join(mkdtempSync(join(tmpdir(), 'minimap-scan-')), 's.json'))
    const found = vi.fn()
    const transcripts = {
      startedSessionsOf: async (ids: string[]) => (ids.includes(parentId) ? [start] : [])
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
})
