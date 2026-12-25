// Wer außerhalb des App-Rahmens einen seiner Stores importiert (oberflaechen-architektur/18, A17): Die Listen unter
// `scripts/quality/app-frame/store-importers/`, eine je Bereich der importierenden Datei, nennen den Stand und schrumpfen
// nur. Eine Zeile ohne ihren Import ist rot, ebenso eine Liste, deren Zahl in der ersten Zeile nicht stimmt, und eine Datei,
// die keine der erlaubten Listen ist (Proben dazu in `rahmen-liste.test.ts`, für beide Ordner). Ein Import ohne Zeile steht in Stufe 0 nur in der Ausgabe; scharf stellt ihn
// oberflaechen-architektur/25 mit `STORE_IMPORTERS_ENFORCED` in `scripts/lib/app-frame.mjs`.
import { describe, expect, it } from 'vitest'
import {
  areaFilesOf,
  judgeStoreImporters,
  parseList,
  readFrameLists,
  readStoreImporterLists
} from '../../scripts/lib/app-frame.mjs'
import { frameStoreImporters, readClasses, readImports } from './rahmen-liste'

const classes = readClasses()
const imports = readImports()
const lists = readStoreImporterLists()
const entries = [...lists].flatMap(([area, { lines }]) => lines.map((line) => ({ area, line })))

const renderer = (path: string) => `src/renderer/src/${path}`
const view = renderer('stores/view.ts')
const drawer = renderer('stores/drawer.ts')

describe('Die Importeure der Rahmen-Stores (oberflaechen-architektur/18)', () => {
  it('stehen mit einer Zeile nur auf der Liste, solange es den Import gibt, je Liste so viele wie ihre Zahl; ein neuer wird gemeldet', () => {
    const { exit, added, message } = judgeStoreImporters(frameStoreImporters(classes, imports), lists)
    if (added.length > 0) {
      console.warn(message)
      // Auf GitHub zusätzlich als Anmerkung am Lauf: Der Test bleibt grün, sein Log liest niemand.
      if (process.env['GITHUB_ACTIONS'])
        for (const line of added) console.log(`::warning title=Neuer Importeur::${line}`)
    }
    expect(exit, message).toBe(0)
  })

  it('haben je Zeile die Form <von> → <store>; eine andere überginge der Vergleich', () => {
    expect(entries.filter(({ line }) => !/^src\/\S+ → src\/renderer\/src\/stores\/\S+\.ts$/.test(line))).toEqual([])
  })

  it('stehen auf genau einer Liste, sortiert', () => {
    const lines = entries.map(({ line }) => line)
    expect(lines.filter((line, index) => lines.indexOf(line) !== index)).toEqual([])
    for (const [area, own] of lists) expect(own.lines, area).toEqual([...own.lines].sort())
  })

  it('stehen auf der Liste ihres Bereichs, wo der Ordner ihn nennt', () => {
    const folder = /^src\/renderer\/src\/components\/(?!frame\/|dialogs\/)([^/]+)\//
    const wrong = entries.filter(({ area, line }) => (folder.exec(line)?.[1] ?? area) !== area)
    expect(wrong).toEqual([])
  })
})

describe('Die Rechnung findet als Importeur', () => {
  const found = (from: string, to = view) => frameStoreImporters(classes, new Map([[from, [to]]]))

  it.each([
    ['eine Komponente eines Bereichs', 'components/costs/Probe.vue'],
    ['einen Store ohne Klasse', 'stores/probe.ts'],
    ['einen fachlichen Dialog', 'components/dialogs/AutopilotDialog.vue'],
    ['den Renderer-Teil einer Erweiterung', 'plugins/git/probe.ts'],
    ['den Host der Erweiterungen', 'plugins/index.ts'],
    ['eine gemeinsame Datei', 'composables/use-busy.ts']
  ])('%s', (_name, path) => {
    expect(found(renderer(path))).toEqual([`${renderer(path)} → ${view}`])
  })

  // Die erste Fachdatei der Ausgangslisten; ist die letzte umgezogen, entfällt der Fall.
  it.each(areaFilesOf(readFrameLists()).slice(0, 1))('eine Fachdatei im Ordner des Rahmens: %s', (areaFile) => {
    expect(found(areaFile)).toEqual([`${areaFile} → ${view}`])
  })

  it('keine Datei des Rahmens und keinen Import eines anderen Stores', () => {
    expect(found(renderer('components/frame/Probe.vue'))).toEqual([])
    expect(found(renderer('stores/view-tabs.ts'))).toEqual([])
    expect(found(renderer('components/costs/Probe.vue'), renderer('stores/sessions.ts'))).toEqual([])
  })
})

describe('Der Vergleich mit den Listen', () => {
  const listed = `${renderer('components/costs/CostsPage.vue')} → ${view}`
  const fresh = `${renderer('components/costs/Probe.vue')} → ${drawer}`
  const own = new Map([['costs', parseList(`Zeilen: 1\n${listed}`)]])

  it('ist rot bei einer verwaisten Zeile und nennt Datei und Zeile', () => {
    const { exit, message } = judgeStoreImporters([], own)
    expect(exit).toBe(1)
    expect(message).toContain(`scripts/quality/app-frame/store-importers/costs.txt: ${listed}`)
  })

  it('meldet einen neuen Import nur, bis die Sperre scharf ist', () => {
    const reported = judgeStoreImporters([listed, fresh], own, false)
    expect(reported).toMatchObject({ exit: 0, added: [fresh], orphaned: [] })
    expect(reported.message).toContain('Neuer Import eines Rahmen-Stores von außerhalb des Rahmens (1), nur gemeldet')
    expect(reported.message).toContain(fresh)
    expect(judgeStoreImporters([listed, fresh], own, true)).toMatchObject({ exit: 1, added: [fresh] })
  })

  it('ist bei einer neuen Zeile in einer neuen Liste rot, auch solange ein neuer Import nur gemeldet wird', () => {
    const given = new Map([...own, ['neuer-bereich', parseList(`Zeilen: 1\n${fresh}`)]])
    expect(judgeStoreImporters([listed, fresh], given, false)).toMatchObject({ exit: 1, added: [fresh] })
  })

  it('lässt eine gelöschte Liste bis zur scharfen Sperre grün, nennt aber ihren Import und die fehlende Datei', () => {
    const { exit, added, message } = judgeStoreImporters([listed], new Map(), false)
    expect({ exit, added }).toEqual({ exit: 0, added: [listed] })
    expect(message).toContain('scripts/quality/app-frame/store-importers/costs.txt')
    expect(judgeStoreImporters([listed], new Map(), true).exit).toBe(1)
  })

  it.skipIf(entries.length === 0)('erkennt beides an den echten Listen', () => {
    // Die Listen als Fund, nicht die Importe: Ein neuer Import im Repo, den der erste Test nur meldet, bricht diesen nicht.
    const [solved, ...rest] = entries.map(({ line }) => line)
    const { exit, added, orphaned } = judgeStoreImporters([...rest, fresh], lists)
    expect(exit).toBe(1)
    expect(added).toEqual([fresh])
    expect(orphaned.map(({ line }) => line)).toEqual([solved])
  })
})
