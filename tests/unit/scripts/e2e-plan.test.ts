// Aufteilung der E2E-Suite für `npm run test:e2e:parallel`.
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  KERN,
  e2eChunks,
  e2eFiles,
  e2eJobs,
  e2eParts,
  fileFilters,
  outputName,
  reportName,
  stageSpecs
} from '../../../scripts/lib/e2e-plan.mjs'

const GB = 1024 ** 3

describe('e2eJobs', () => {
  it('nimmt eine verlangte Zahl', () => {
    expect(e2eJobs('3', { cores: 2, freeBytes: GB })).toBe(3)
  })

  it('richtet sich sonst nach Kernen und freiem Speicher, mit Reserve und höchstens vier', () => {
    expect(e2eJobs(undefined, { cores: 22, freeBytes: 32 * GB })).toBe(4)
    expect(e2eJobs(undefined, { cores: 8, freeBytes: 32 * GB })).toBe(3)
    expect(e2eJobs(undefined, { cores: 22, freeBytes: 6 * GB })).toBe(1)
  })

  it('läuft ohne Ungültiges mindestens in einem Teil', () => {
    expect(e2eJobs('0', { cores: 1, freeBytes: 0 })).toBe(1)
    expect(e2eJobs('zwei', { cores: 1, freeBytes: 0 })).toBe(1)
  })
})

describe('e2eParts', () => {
  it('teilt die erste Stufe und fährt die übrigen daneben in einem Lauf', () => {
    expect(e2eParts(2)).toEqual([
      { label: 'fake 1/2', args: ['--stage=fake', '--shard=1/2'], verdict: 'fake-1-verdict.json' },
      { label: 'fake 2/2', args: ['--stage=fake', '--shard=2/2'], verdict: 'fake-2-verdict.json' },
      { label: 'übrige', args: ['--skip-stage=fake'] }
    ])
  })

  it('gibt mit Teilen nach Zeit jedem Teil seine Dateien und seine Nummer', () => {
    const chunks = [{ files: ['01-a.e2e.mjs', '02-b.e2e.mjs'] }, { files: ['03-c.e2e.mjs'] }]
    expect(e2eParts(4, chunks)).toEqual([
      {
        label: 'fake 1/2',
        args: ['--stage=fake', '--part=1', '--files=01-a.e2e.mjs,02-b.e2e.mjs'],
        verdict: 'fake-1-verdict.json'
      },
      { label: 'fake 2/2', args: ['--stage=fake', '--part=2', '--files=03-c.e2e.mjs'], verdict: 'fake-2-verdict.json' },
      { label: 'übrige', args: ['--skip-stage=fake'] }
    ])
  })
})

describe('reportName', () => {
  it('nennt den Bericht nach Stufe und, falls geteilt, nach Teil', () => {
    expect(reportName('fake', undefined)).toBe('fake-result.json')
    expect(reportName('real', undefined)).toBe('real-result.json')
    expect(reportName('fake', '3')).toBe('fake-3-result.json')
    expect(reportName('fake', '3', 'list')).toBe('fake-3-list.json')
    expect(reportName('real', undefined, 'verdict')).toBe('real-verdict.json')
  })

  it('nennt das Protokoll der Vertragsabweichungen nach Stufe und Teil, als .log', () => {
    expect(reportName('fake', '2', 'contract-mismatches')).toBe('fake-2-contract-mismatches.log')
    expect(reportName('sprache', undefined, 'contract-mismatches')).toBe('sprache-contract-mismatches.log')
  })
})

describe('outputName', () => {
  it('gibt jeder Stufe und jedem Teil einen eigenen Ordner für Playwright, denn Playwright leert ihn bei jedem Lauf', () => {
    expect(outputName('fake', undefined)).toBe('playwright-fake')
    expect(outputName('fake', '2')).toBe('playwright-fake-2')
    expect(outputName('real', undefined)).toBe('playwright-real')
    const names = ['fake', 'real', 'sprache', 'englisch'].flatMap((stage) =>
      [undefined, '1', '2'].map((part) => outputName(stage, part))
    )
    expect(new Set(names).size).toBe(names.length)
  })
})

describe('e2eChunks', () => {
  const sizes = (chunks: { files: string[] }[] | undefined) => chunks?.map(({ files }) => files.length)

  it('teilt zusammenhängend in alphabetischer Folge, der längste Teil so kurz wie möglich', () => {
    const timings = { 'a.e2e.mjs': 10, 'b.e2e.mjs': 10, 'c.e2e.mjs': 30, 'd.e2e.mjs': 5, 'e.e2e.mjs': 5 }
    const chunks = e2eChunks(['e.e2e.mjs', 'c.e2e.mjs', 'a.e2e.mjs', 'd.e2e.mjs', 'b.e2e.mjs'], timings, 3)
    expect(chunks).toEqual([
      { files: ['a.e2e.mjs', 'b.e2e.mjs'], seconds: 20 },
      { files: ['c.e2e.mjs'], seconds: 30 },
      { files: ['d.e2e.mjs', 'e.e2e.mjs'], seconds: 10 }
    ])
  })

  it('ordnet wie Playwright: 04- vor 04b, 22- vor 22b', () => {
    const specs = ['22b-x.e2e.mjs', '04b-y.e2e.mjs', '22-x.e2e.mjs', '04-y.e2e.mjs']
    const timings = Object.fromEntries(specs.map((name) => [name, 1]))
    expect(e2eChunks(specs, timings, 1)?.[0]?.files).toEqual([
      '04-y.e2e.mjs',
      '04b-y.e2e.mjs',
      '22-x.e2e.mjs',
      '22b-x.e2e.mjs'
    ])
  })

  it('lässt bei mehr Teilen als Dateien keinen Teil leer', () => {
    const timings = { 'a.e2e.mjs': 3, 'b.e2e.mjs': 4 }
    expect(sizes(e2eChunks(['a.e2e.mjs', 'b.e2e.mjs'], timings, 4))).toEqual([1, 1])
  })

  it('nimmt mindestens einen Teil', () => {
    expect(sizes(e2eChunks(['a.e2e.mjs', 'b.e2e.mjs'], { 'a.e2e.mjs': 1 }, 0))).toEqual([2])
  })

  it('zählt Dateien ohne Messung mit dem Median der gemessenen', () => {
    const timings = { 'a.e2e.mjs': 10, 'b.e2e.mjs': 20, 'c.e2e.mjs': 90 }
    const chunks = e2eChunks(['a.e2e.mjs', 'b.e2e.mjs', 'c.e2e.mjs', 'neu.e2e.mjs'], timings, 2)
    expect(chunks).toEqual([
      { files: ['a.e2e.mjs', 'b.e2e.mjs'], seconds: 30 },
      { files: ['c.e2e.mjs', 'neu.e2e.mjs'], seconds: 110 }
    ])
  })

  it('gibt ohne Messung oder ohne Dateien nichts, dann gilt die Teilung nach Fällen', () => {
    expect(e2eChunks(['a.e2e.mjs'], {}, 2)).toBeUndefined()
    expect(e2eChunks([], { 'a.e2e.mjs': 1 }, 2)).toBeUndefined()
  })

  it('gleicht viele Dateien besser aus als gleich viele Dateien je Teil', () => {
    const specs = Array.from({ length: 12 }, (_, index) => `${String(index).padStart(2, '0')}.e2e.mjs`)
    const timings = Object.fromEntries(specs.map((name, index) => [name, index < 3 ? 40 : 5]))
    const chunks = e2eChunks(specs, timings, 3) ?? []
    expect(Math.max(...chunks.map(({ seconds }) => seconds))).toBe(80)
    expect(chunks.flatMap(({ files }) => files)).toEqual(specs)
  })
})

describe('e2eFiles', () => {
  const matches = (filters: string[] | undefined, path: string) => filters?.some((f) => new RegExp(f).test(path))
  const job07 = 'jobs/07-backlog-steuern'

  it('läuft ohne Auswahl über alle Dateien', () => {
    expect(e2eFiles(['--stage=fake'])).toBeUndefined()
  })

  it('wählt über den Anfang eines Job-Ordners oder einer Eigenschaft, mit beiden Pfadtrennern', () => {
    const filters = e2eFiles(['--files=07,raster'])
    expect(matches(filters, `C:\\repo\\tests\\e2e\\jobs\\07-backlog-steuern\\ticket-anlegen.e2e.mjs`)).toBe(true)
    expect(matches(filters, '/repo/tests/e2e/eigenschaften/raster-unter-last.e2e.mjs')).toBe(true)
    expect(matches(filters, '/repo/tests/e2e/jobs/17-x/raster.e2e.mjs')).toBe(false)
    expect(matches(filters, '/repo/tests/e2e/eigenschaften/terminal-flut.e2e.mjs')).toBe(false)
    expect(matches(filters, '/repo/tests/e2e/messen/raster.e2e.mjs')).toBe(false)
  })

  it('wählt mit einem Pfad ab tests/e2e/ dessen Anfang, mit ganzem Namen genau diese Datei', () => {
    const prefix = e2eFiles([`--files=${job07}/ticket`])
    expect(matches(prefix, `/repo/tests/e2e/${job07}/ticket-anlegen.e2e.mjs`)).toBe(true)
    expect(matches(prefix, `C:\\repo\\tests\\e2e\\jobs\\07-backlog-steuern\\ticket-weiterschieben.e2e.mjs`)).toBe(true)
    expect(matches(prefix, `/repo/tests/e2e/${job07}/feature-anlegen.e2e.mjs`)).toBe(false)
    const exact = e2eFiles([`--files=${job07}/ticket-anlegen.e2e.mjs`])
    expect(matches(exact, `/repo/tests/e2e/${job07}/ticket-anlegen.e2e.mjs`)).toBe(true)
    expect(matches(exact, `/repo/tests/e2e/${job07}/x-ticket-anlegen.e2e.mjs`)).toBe(false)
  })

  it('behandelt Sonderzeichen im Namen wörtlich und lässt leere Namen weg', () => {
    expect(matches(fileFilters(['04.e2e.mjs']), '/r/e2e/jobs/04-e2e-mjs')).toBe(false)
    expect(fileFilters(['', ''])).toBeUndefined()
    expect(e2eFiles(['--files='])).toBeUndefined()
  })

  it('nimmt mit --kern die Hauptwege, und jeder davon trifft eine Datei der Stufe', () => {
    const specs = stageSpecs(join(import.meta.dirname, '../../e2e'))
    expect(e2eFiles(['--kern'])).toHaveLength(KERN.length)
    for (const filter of fileFilters(KERN) ?? [])
      expect(
        specs.some((spec) => new RegExp(filter).test(`/r/tests/e2e/${spec}`)),
        filter
      ).toBe(true)
    expect(matches(e2eFiles(['--kern']), `/r/tests/e2e/${job07}/backlog-ueberblicken.e2e.mjs`)).toBe(true)
    expect(matches(e2eFiles(['--kern']), `/r/tests/e2e/${job07}/feature-anlegen.e2e.mjs`)).toBe(false)
  })
})

describe('stageSpecs', () => {
  const specs = stageSpecs(join(import.meta.dirname, '../../e2e'))

  it('nennt Eigenschaften und Journeys relativ zu tests/e2e/, in der Reihenfolge von Playwright', () => {
    expect(specs.every((spec) => /^(eigenschaften|jobs)\/.+\.e2e\.mjs$/.test(spec))).toBe(true)
    expect(specs).toEqual([...specs].sort())
  })

  it('fährt die Eigenschaft mit dem ersten Fenster des Laufs zuerst', () => {
    expect(specs[0]).toBe('eigenschaften/erstes-fenster.e2e.mjs')
  })
})
