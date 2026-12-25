// Sehr große und sehr kaputte Laufdateien: Der Leitstand entsteht trotzdem, und in Sekunden, nicht in Minuten.
import { expect, it } from 'vitest'
import { readDepartment } from '@scripts/leitstand/dateien.ts'
import { overview } from '@scripts/leitstand/rechnen.ts'
import { file, NOW, runOf, updated } from './leitstand.testutil.ts'

const MANY = 40_000
const many = (write: (i: number) => object, length = MANY) => Array.from({ length }, (_, i) => write(i))
/** Quadratisch gerechnet dauerte jeder Fall ein Vielfaches davon. */
const SOON = 5000
const secondsFor = (part: object) => {
  const files = [file('bau', part)]
  const start = performance.now()
  const state = overview(runOf({ title: 'K' }), files, { now: NOW })
  return { state, took: performance.now() - start }
}

it('rechnet viele Befunde und Pakete in einem Durchgang', () => {
  const { state, took } = secondsFor({
    packages: many((i) => ({ id: `p${i}` })),
    findings: many((i) => ({ id: `K${i}`, package: `p${i}`, severity: 'P2', owner: 'bau' }))
  })
  expect(state.findings).toHaveLength(MANY)
  expect(took).toBeLessThan(SOON)
}, 120_000)

it('rechnet viele Fragen unter einer Kennung in einem Durchgang', () => {
  const { state, took } = secondsFor({ questions: many((i) => ({ id: 'dauer', text: `Wie lange ${i}?` }), 2 * MANY) })
  expect(state.questions).toHaveLength(2 * MANY)
  expect(took).toBeLessThan(SOON)
}, 120_000)

it('liest eine Datei mit Hunderttausenden kaputter Einträge, statt abzubrechen', () => {
  const [entry] = runOf({ title: 'K', departments: [{ id: 'bau', branch: 'x', file: 'bau.json' }] }).departments
  const findings = `[${'{"id":"K1","title":7},'.repeat(200_000)}{"id":"K2"}]`
  const read = readDepartment(entry!, () => `{"updated":"${updated}","findings":${findings}}`)
  expect(read).toMatchObject({ problem: undefined })
  expect('findings' in read && read.findings).toHaveLength(200_001)
  expect(read.warnings?.at(-1)).toBe('und 199995 weitere kaputte Angaben')
}, 60_000)
