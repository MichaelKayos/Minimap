// Auswertung der E2E-Zeiten (`scripts/measure/e2e-timings.mjs`) an einem kleinen Bericht.
import { describe, expect, it } from 'vitest'
import {
  fileTimings,
  parseTimings,
  secondsFor,
  slowestTests,
  specTimings,
  testsOf
} from '../../../scripts/lib/e2e-timings.mjs'

const report = {
  suites: [
    {
      title: 'a.e2e.mjs',
      file: 'a.e2e.mjs',
      specs: [{ title: 'eins', file: 'a.e2e.mjs', tests: [{ results: [{ duration: 1000 }, { duration: 500 }] }] }],
      suites: [
        {
          title: 'Gruppe',
          file: 'a.e2e.mjs',
          specs: [{ title: 'zwei', file: 'a.e2e.mjs', tests: [{ results: [{ duration: 200 }] }] }]
        }
      ]
    },
    {
      title: 'b.e2e.mjs',
      file: 'b.e2e.mjs',
      specs: [{ title: 'drei', file: 'b.e2e.mjs', tests: [{ results: [{ duration: 4000 }] }] }]
    }
  ]
}

describe('E2E-Zeiten', () => {
  it('zählt alle Versuche eines Falls und nennt die Gruppe im Titel', () => {
    expect(testsOf(report)).toEqual([
      { file: 'a.e2e.mjs', title: 'eins', ms: 1500 },
      { file: 'a.e2e.mjs', title: 'Gruppe › zwei', ms: 200 },
      { file: 'b.e2e.mjs', title: 'drei', ms: 4000 }
    ])
  })

  it('summiert je Datei, die langsamste zuerst', () => {
    expect(fileTimings(report)).toEqual([
      { file: 'b.e2e.mjs', ms: 4000, tests: 1 },
      { file: 'a.e2e.mjs', ms: 1700, tests: 2 }
    ])
  })

  it('nennt die langsamsten Fälle', () => {
    expect(slowestTests(report, 1)).toEqual([{ file: 'b.e2e.mjs', title: 'drei', ms: 4000 }])
  })

  it('ein leerer Bericht hat keine Fälle', () => {
    expect(fileTimings({})).toEqual([])
  })
})

describe('tests/e2e/timings.json', () => {
  const fake = (file: string, duration: number) => ({
    suites: [{ title: file, file, specs: [{ title: 'x', file, tests: [{ results: [{ duration }] }] }] }]
  })

  it('trägt Sekunden je Spec-Name ein, ersetzt ältere Messungen und behält die übrigen', () => {
    const reports = [fake('jobs/02-x/b.e2e.mjs', 12_345), fake('eigenschaften/c.e2e.mjs', 1_000)]
    const known = { 'jobs/01-x/a.e2e.mjs': 7, 'jobs/02-x/b.e2e.mjs': 99 }
    const present = ['eigenschaften/c.e2e.mjs', 'jobs/01-x/a.e2e.mjs', 'jobs/02-x/b.e2e.mjs']
    expect(specTimings(reports, known, present)).toEqual({
      'eigenschaften/c.e2e.mjs': 1,
      'jobs/01-x/a.e2e.mjs': 7,
      'jobs/02-x/b.e2e.mjs': 12.3
    })
  })

  it('lässt Dateien weg, die es nicht mehr gibt, und Dateien anderer Stufen', () => {
    const reports = [fake('jobs\\03-x\\neu.e2e.mjs', 2_000), fake('messen/inbox/last.e2e.mjs', 5_000)]
    const timings = specTimings(reports, { '01-erster-start.e2e.mjs': 3 }, ['jobs/03-x/neu.e2e.mjs'])
    expect(timings).toEqual({ 'jobs/03-x/neu.e2e.mjs': 2 })
  })

  it('schreibt die Namen sortiert', () => {
    const timings = specTimings([], { 'b.e2e.mjs': 1, 'a.e2e.mjs': 2 }, ['a.e2e.mjs', 'b.e2e.mjs'])
    expect(Object.keys(timings)).toEqual(['a.e2e.mjs', 'b.e2e.mjs'])
  })

  it('liest nur Zahlen ab null', () => {
    expect(parseTimings({ 'a.e2e.mjs': 3, 'b.e2e.mjs': 'drei', 'c.e2e.mjs': -1 })).toEqual({ 'a.e2e.mjs': 3 })
    expect(parseTimings([1, 2])).toEqual({})
    expect(parseTimings(null)).toEqual({})
  })

  it('setzt fehlende Dateien auf den Median, bei gerader Zahl auf die Mitte der beiden mittleren', () => {
    expect(secondsFor(['a', 'x'], { a: 1, b: 5, c: 9 })).toEqual([1, 5])
    expect(secondsFor(['x'], { a: 1, b: 3 })).toEqual([2])
    expect(secondsFor(['x'], {})).toBeUndefined()
  })
})
