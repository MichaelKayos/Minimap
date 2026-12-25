// Das Lesen der Listen und das Urteil über den Lauf von fallow für die Grenze des App-Rahmens (oberflaechen-architektur/17),
// ohne fallow. Den Vergleich
// mit den Ausgangslisten selbst prüft tests/lint/rahmen-liste.test.ts.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { judgeFrameRun, parseList, readLists } from '../../../scripts/lib/app-frame.mjs'

const violation = (from_path: string, to_path: string) => ({ from_path, to_path, line: 3 })
const listed = violation('src/a.ts', 'src/costs/b.ts')
const fresh = violation('src/a.ts', 'src/costs/neu.ts')
const lists = new Map([['costs', parseList('Zeilen: 1\nsrc/a.ts → src/costs/b.ts\n')]])
const stdout = (...violations: object[]) => JSON.stringify({ boundary_violations: violations })

describe('readLists', () => {
  let folder = ''
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-listen-'))
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it('liest jede .txt direkt im Ordner, auch eine mit fremdem Namen', () => {
    writeFileSync(join(folder, 'costs.txt'), 'Zeilen: 1\nsrc/a.ts → src/costs/b.ts\n')
    writeFileSync(join(folder, 'neu.txt'), 'Zeilen: 0\n')
    expect(readLists(folder)).toEqual(
      new Map([
        ['costs', { count: 1, lines: ['src/a.ts → src/costs/b.ts'], strays: [] }],
        ['neu', { count: 0, lines: [], strays: [] }]
      ])
    )
  })

  it('übergeht Unterordner und andere Endungen: Was dort steht, deckt keinen Import', () => {
    mkdirSync(join(folder, 'costs'))
    for (const name of ['costs/costs.txt', 'costs.TXT', 'costs.md', 'costs.txt.bak'])
      writeFileSync(join(folder, name), 'Zeilen: 1\nsrc/a.ts → src/costs/b.ts\n')
    expect(readLists(folder)).toEqual(new Map())
  })

  it('liest einen fehlenden Ordner als leer: Mit der letzten Liste verschwindet er aus Git', () => {
    expect(readLists(join(folder, 'fehlt'))).toEqual(new Map())
  })
})

describe('judgeFrameRun', () => {
  // fallow endet mit 1, wenn es Verstöße als Fehler meldet; über den Ausgang entscheidet trotzdem der Vergleich.
  it.each([0, 1])('sauber: Exit 0, wenn jeder Verstoß auf den Listen steht (fallow endete mit %i)', (status) => {
    expect(judgeFrameRun({ status, stdout: stdout(listed) }, lists)).toMatchObject({
      exit: 0,
      message: 'Importe des App-Rahmens in Bereiche: 1, auf den Ausgangslisten: 1.'
    })
  })

  it.each([0, 1])('neuer Import: Exit 1 mit seiner Zeile (fallow endete mit %i)', (status) => {
    const { exit, message } = judgeFrameRun({ status, stdout: stdout(listed, fresh) }, lists)
    expect(exit).toBe(1)
    expect(message).toContain('Neuer Import des App-Rahmens in einen Bereich (1)')
    expect(message).toContain('  src/a.ts → src/costs/neu.ts')
  })

  it('neuer Import über eine neue Liste mit richtiger Zahl: Exit 1 mit der Datei', () => {
    const grown = new Map([...lists, ['neuer-bereich', parseList('Zeilen: 1\nsrc/a.ts → src/costs/neu.ts\n')]])
    const { exit, message } = judgeFrameRun({ status: 0, stdout: stdout(listed, fresh) }, grown)
    expect(exit).toBe(1)
    expect(message).toContain(
      'scripts/quality/app-frame/imports/neuer-bereich.txt: Eine neue Liste darf nicht dazukommen'
    )
  })

  it('gelöster Import: Exit 1 mit der Zeile, die zu streichen ist', () => {
    const { exit, message } = judgeFrameRun({ status: 0, stdout: stdout() }, lists)
    expect(exit).toBe(1)
    expect(message).toContain('scripts/quality/app-frame/imports/costs.txt: src/a.ts → src/costs/b.ts')
  })

  it.each([
    ['kein JSON', 'fallow: kaputt', 'fallow architecture lieferte kein lesbares JSON.'],
    [
      'ohne das erwartete Feld',
      '{}',
      'Der Bericht von fallow architecture hat nicht den erwarteten Aufbau (boundary_violations fehlt).'
    ]
  ])('unlesbarer Bericht, %s: Exit 2', (_name, text, message) => {
    expect(judgeFrameRun({ status: 0, stdout: text }, lists)).toEqual({ exit: 2, message })
  })

  it('gescheitertes fallow: Exit 2 mit Status und Ausgabe, auch wenn der Bericht sauber aussieht', () => {
    expect(judgeFrameRun({ status: 2, stdout: stdout(listed) }, lists)).toEqual({
      exit: 2,
      message: `fallow architecture ist gescheitert (Exit 2): ${stdout(listed)}`
    })
  })

  it('durch ein Signal beendetes oder nicht gestartetes fallow: Exit 2 statt Absturz', () => {
    expect(judgeFrameRun({ status: null, stdout: '' }, lists)).toEqual({
      exit: 2,
      message: 'fallow architecture ist gescheitert (Exit keiner): '
    })
    expect(judgeFrameRun({ status: null, stdout: null }, lists).exit).toBe(2)
  })
})
