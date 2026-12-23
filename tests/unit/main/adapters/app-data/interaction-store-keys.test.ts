/**
 * Schlüssel der Umgebungen im Interaktionsspeicher (agent-driven-interactions/02):
 * Dieselbe Umgebung in anderer Schreibung (`C:/Projekt`, `c:\projekt`) findet
 * ihren Eintrag nach derselben Regel wie das Fenster (`sameFolder`) und legt
 * keinen zweiten an; eine verschachtelte Umgebung bleibt getrennt.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { EMPTY_VIEW } from '@src/shared/interactions/checkpoint'
import { sameFolder } from '@src/shared/path-containment'
import { iid, opened, T0 } from '@tests/interaction-store/conformance'

let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-interaction-keys-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const storeOver = () =>
  createInteractionStore(
    createAppData((name) => join(folder, name), { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }),
    () => T0,
    (a, b) => sameFolder(a, b, 'win32')
  )
const keys = () => Object.keys(JSON.parse(readFileSync(join(folder, 'interactions.json'), 'utf8')).environments)

it('findet dieselbe Umgebung in anderer Schreibung und legt keinen zweiten Eintrag an', () => {
  const store = storeOver()
  store.save('C:/Projekt', { interaction: opened('i1'), view: EMPTY_VIEW, base: 0 })
  expect(storeOver().latest('c:\\projekt', iid('i1'))).toMatchObject({ interaction: { id: 'i1' } })
  store.save('c:\\projekt\\', { interaction: opened('i2'), view: EMPTY_VIEW, base: 0 })
  expect(keys()).toEqual(['C:/Projekt'])
  expect(storeOver().load('C:\\PROJEKT')).toMatchObject({ interactions: [{}, {}] })
})

it('hält eine verschachtelte Umgebung getrennt', () => {
  const store = storeOver()
  store.save('C:/Projekt', { interaction: opened('i1'), view: EMPTY_VIEW, base: 0 })
  expect(store.load('C:/Projekt/sub')).toEqual({ interactions: [], pending: [], losses: [] })
  store.save('C:/Projekt/sub', { interaction: opened('i2'), view: EMPTY_VIEW, base: 0 })
  expect(keys()).toEqual(['C:/Projekt', 'C:/Projekt/sub'])
})
