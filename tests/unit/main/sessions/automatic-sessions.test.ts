import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createAutomaticSessionsStore } from '@src/main/adapters/app-data/automatic-sessions'
import { sid } from '@tests/fakes/session-id'

const first = sid('aaaaaaaa-0000-4000-8000-000000000001')
const second = sid('bbbbbbbb-0000-4000-8000-000000000002')
const third = sid('cccccccc-0000-4000-8000-000000000003')

describe('Speicher der automatisch gestarteten Sessions', () => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-automatic-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  /** Ein eigener Ordner je Fall: Die Datei heißt immer `automatic-sessions.json`. */
  const profile = (name: string): string => {
    const dir = join(folder, name)
    mkdirSync(dir)
    return dir
  }
  const dataIn = (dir: string) => createAppData((name) => join(dir, name))

  it('beginnt leer ohne Datei und bei kaputter Datei', () => {
    expect([...createAutomaticSessionsStore(dataIn(profile('fehlt'))).ids()]).toEqual([])
    const broken = profile('kaputt')
    writeFileSync(join(broken, 'automatic-sessions.json'), '{nicht json')
    expect([...createAutomaticSessionsStore(dataIn(broken)).ids()]).toEqual([])
  })

  it('merkt eine ID, schreibt nur bei Neuem und liest sie wieder', () => {
    const dir = profile('merken')
    const file = join(dir, 'automatic-sessions.json')
    const store = createAutomaticSessionsStore(dataIn(dir))
    expect(store.add(first)).toBe(true)
    const written = readFileSync(file, 'utf8')
    expect(store.add(first)).toBe(false)
    expect(readFileSync(file, 'utf8')).toBe(written)
    expect([...createAutomaticSessionsStore(dataIn(dir)).ids()]).toEqual([first])
  })

  it('behält höchstens so viele IDs und lässt die ältesten fallen', () => {
    const store = createAutomaticSessionsStore(dataIn(profile('viele')), 2)
    store.add(first)
    store.add(second)
    store.add(third)
    expect([...store.ids()]).toEqual([second, third])
  })

  it('überschreibt eine Datei nicht, die nur gerade nicht lesbar ist, merkt die ID aber im Speicher (Integration P2-5)', () => {
    // Ein Ordner statt der Datei: Lesen schlägt mit EISDIR fehl, nicht mit ENOENT.
    const dir = profile('ordner')
    mkdirSync(join(dir, 'automatic-sessions.json'))
    const store = createAutomaticSessionsStore(dataIn(dir))
    expect([...store.ids()]).toEqual([])
    expect(store.add(first)).toBe(true)
    expect([...store.ids()]).toEqual([first])
    expect(store.add(first)).toBe(false)
  })

  it('schreibt eine nur im Speicher gemerkte ID, sobald die Datei wieder lesbar ist', () => {
    const dir = profile('später')
    const blocked = join(dir, 'automatic-sessions.json')
    mkdirSync(blocked)
    const store = createAutomaticSessionsStore(dataIn(dir))
    store.add(first)
    rmSync(blocked, { recursive: true })
    store.add(second)
    expect([...createAutomaticSessionsStore(dataIn(dir)).ids()]).toEqual([first, second])
  })
})
