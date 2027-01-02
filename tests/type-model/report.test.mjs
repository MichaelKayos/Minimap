/** Prüft die Kette vom TypeScript-Programm über das Typnetz bis zum Offline-Export. */
import { test, expect, vi } from 'vitest'
import ts from 'typescript'
import { join } from 'node:path'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { graph } from '../../scripts/type-model/graph.mjs'
import { board } from '../../scripts/type-model/board.mjs'
import { facts, jobStep, reportFailed } from '../../scripts/type-model/facts.mjs'
import { suite } from '../../scripts/type-model/suite.mjs'
import { journalPath } from '../../scripts/type-model/journal.mjs'
import { comparePairs } from '../../scripts/type-model/compare-pairs.mjs'
import { renderBriefing } from '../../scripts/type-model/briefing.mjs'
import { chromium } from '@playwright/test'

test('Kardinalität, Richtung und Herkunft bleiben im Canvas erhalten', () => {
  const path = join(process.cwd(), 'src', 'beispiel.ts')
  const source = ts.createSourceFile(
    path,
    `
 enum State { Open }
 interface Item { name: string; related?: Item; state: State }
 type View = { item:Item; values:Item[]; nested:ReadonlyArray<Item>; ref: Item | undefined }
 class Store implements Item {
  name=''; state=State.Open
  constructor(item:Item){}
  get():View { const ignored: Store = this; throw 1 }
 }
 class Derived extends Store {}
 `,
    ts.ScriptTarget.Latest,
    true
  )
  const host = ts.createCompilerHost({ noLib: true })
  host.getSourceFile = (name) => (name === path ? source : undefined)
  const contracts = []
  const types = graph(contracts, ts.createProgram([path], { noLib: true }, host))
  const id = (name) => types.find((t) => t.name === name).id
  expect(types.map((t) => t.name)).toEqual(['Derived', 'Item', 'State', 'Store', 'View'])
  expect(types[id('View')].links.map((l) => l.label)).toEqual(['item 1', 'values 0..*', 'nested 0..*', 'ref 0..1'])
  expect(contracts[id('Item')]).toHaveLength(3)
  const direct = board(types, id('Store'))
  expect(direct.edges.map((e) => e.label)).toEqual(['implements', 'Konstruktor', 'get()'])
  expect(direct.edges.every((e) => e.fromNode === 'root')).toBe(true)
  const incoming = board(types, id('Item'), true)
  expect(incoming.pages).toBe(2)
  expect(incoming.edges.every((e) => e.toNode === 'root')).toBe(true)
  expect(board(types, id('Item'), true, 1).edges).toHaveLength(1)
})
test('Lokale Messungen unterscheiden fehlende Projektlage von einer leeren Messung', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'bericht-'))
  t.onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
  expect(facts(dir, [], []).priorities).toBeNull()
  writeFileSync(
    join(dir, 'Projektlage.json'),
    JSON.stringify({ health: { files: [{ path: 'src/a.ts', commits: 2 }] } })
  )
  expect(facts(dir, [], []).measured.health.files[0].flagged).toBe(0)
  writeFileSync(join(dir, 'eins.test.ts'), "it('a',()=>{})")
  expect(suite([dir]).totals).toMatchObject({ files: 1, cases: 1 })
  expect(journalPath(dir)).not.toContain(dir)
  expect(journalPath(dir)).not.toEqual(journalPath(dir + '2'))
})
test('CI-Schritte geben keine Argumente oder freien Befehle weiter', () => {
  expect(jobStep({ name: 'Job', step: 'Run npm run check:push -- --voll' }).step).toBe('Run npm run check:push')
  expect(jobStep({ name: 'Job', step: 'Run node privat' }).step).toBe('Befehl')
  expect(jobStep({ name: 'Job' }).step).toBe('Unbekannt')
})
test('Paarvergleich filtert alte und neue Fundstellen nach Name und Entscheidung', () => {
  const pair = {
    left: { path: 'a', name: 'Item' },
    right: { path: 'b', name: 'Entry' },
    family: 'Daten',
    group: 'g',
    decision: 'keep',
    priority: 'P3',
    score: 1
  }
  const now = { pairs: [pair] }
  expect(comparePairs(now, null, {}).pairs).toEqual([pair])
  expect(comparePairs(now, now, { group: 'g', query: 'item', priority: 'P3', decision: 'keep' }).pairs[0].change).toBe(
    'gleich'
  )
  expect(comparePairs(now, { pairs: [{ ...pair, score: 0.8 }] }, {}).pairs[0].change).toBe('geändert')
  expect(comparePairs(now, { pairs: [] }, {}).pairs[0].change).toBe('neu')
  expect(comparePairs({ pairs: [] }, now, { decision: 'merge' }).removed).toEqual([])
})
test('Briefing sperrt externe Anfragen und schließt Chromium auch bei Seitenfehlern', async (t) => {
  const close = vi.fn(),
    pdf = vi.fn(() => Buffer.from('PDF')),
    abort = vi.fn()
  let onError
  const page = {
    on: (_, listener) => {
      onError = listener
    },
    route: (_, callback) => callback({ abort }),
    setContent: vi.fn(),
    locator: () => ({ click: vi.fn(), first: () => ({ waitFor: vi.fn() }) }),
    pdf
  }
  vi.stubEnv('INSPECTOR_CHROMIUM', 'test')
  const launch = vi.spyOn(chromium, 'launch').mockResolvedValue({ newPage: async () => page, close })
  t.onTestFinished(() => {
    launch.mockRestore()
    vi.unstubAllEnvs()
  })
  expect(await renderBriefing('<main/>')).toEqual(Buffer.from('PDF'))
  expect(abort).toHaveBeenCalledOnce()
  page.setContent.mockImplementation(() => onError(new Error('Seitenfehler')))
  await expect(renderBriefing('')).rejects.toThrow('Seitenfehler')
  expect(close).toHaveBeenCalledTimes(2)
  expect(pdf).toHaveBeenCalledOnce()
})

test('Fehler beim Aufruf sind von fachlich roten Berichten unterscheidbar', () => {
  expect(reportFailed({}, { status: 1 })).toBe(true)
  expect(reportFailed({ kind: 'architecture' }, { status: 1 })).toBe(false)
  expect(reportFailed({ testResults: [] }, { status: 1 })).toBe(false)
  expect(reportFailed({}, { status: 0, error: 'Start' })).toBe(true)
})
