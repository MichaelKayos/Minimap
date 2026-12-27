// Gemessene Zuordnung von Quelldateien zu Spec-Dateien für `--affected` (testarchitektur/71).
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { affectedSpecs, ciSelection } from '../../../scripts/lib/e2e-affected.mjs'
import {
  buildImpact,
  compareImpact,
  executedOffsets,
  impactRunArgs,
  impactSpecs,
  lineStarts,
  loadImpact,
  positionAt,
  readImpact,
  repoSource,
  START
} from '../../../scripts/lib/e2e-impact.mjs'

const specs = [
  'eigenschaften/erstes-fenster.e2e.mjs',
  'jobs/01-a/x.e2e.mjs',
  'jobs/02-b/y.e2e.mjs',
  'jobs/17-c/z.e2e.mjs'
]

describe('positionAt', () => {
  it('rechnet einen Versatz in Zeile und Spalte um, beide ab 0', () => {
    const starts = lineStarts('ab\ncde\r\nf')
    expect(starts).toEqual([0, 3, 8])
    expect(positionAt(starts, 0)).toEqual({ line: 0, column: 0 })
    expect(positionAt(starts, 4)).toEqual({ line: 1, column: 1 })
    expect(positionAt(starts, 8)).toEqual({ line: 2, column: 0 })
  })
})

describe('repoSource', () => {
  const root = 'C:/repo'
  it('führt eine Quelle der Sourcemap auf einen Pfad unter src/ zurück', () => {
    expect(repoSource('C:/repo/out-e2e-impact/main', '../../src/main/studio/ids.ts', root)).toBe(
      'src/main/studio/ids.ts'
    )
    expect(
      repoSource('C:\\repo\\out-e2e-impact\\renderer\\assets', '../../../src/renderer/src/App.vue', 'C:\\repo')
    ).toBe('src/renderer/src/App.vue')
  })

  it('übergeht Pakete, Testbau und Fakes', () => {
    expect(repoSource('C:/repo/out-e2e-impact/main', '../../node_modules/valibot/dist/index.js', root)).toBeUndefined()
    expect(repoSource('C:/repo/out-e2e-impact/main', '../../tests/fakes/platform.ts', root)).toBeUndefined()
    expect(repoSource('C:/repo/out-e2e-impact/main', '\0plugin-vue:export-helper', root)).toBeUndefined()
  })
})

describe('executedOffsets', () => {
  it('nennt die Anfänge der ausgeführten Funktionen ohne den Rumpf des Skripts', () => {
    const functions = [
      { functionName: '', ranges: [{ startOffset: 0, endOffset: 900, count: 1 }] },
      { functionName: 'a', ranges: [{ startOffset: 10, endOffset: 20, count: 3 }] },
      { functionName: 'b', ranges: [{ startOffset: 30, endOffset: 40, count: 0 }] },
      { functionName: '', ranges: [{ startOffset: 50, endOffset: 60, count: 1 }] }
    ]
    expect(executedOffsets(functions)).toEqual([10, 50])
  })
})

describe('buildImpact', () => {
  const records = [
    {
      startup: ['src/main/index.ts'],
      specs: {
        'eigenschaften/erstes-fenster.e2e.mjs': ['src/shared/poll.ts', 'src/renderer/src/App.vue'],
        'jobs/01-a/x.e2e.mjs': ['src/shared/poll.ts', 'src/main/setup/run.ts']
      }
    },
    {
      startup: ['src/main/index.ts'],
      specs: { 'jobs/01-a/x.e2e.mjs': ['src/main/setup/plan.ts', 'src/shared/poll.ts'] }
    }
  ]

  it('vereint die Läufe; Start und was fast jede Spec ausführt, gilt für alle', () => {
    expect(buildImpact(records, { commit: 'abc', share: 0.8 })).toEqual({
      version: 1,
      commit: 'abc',
      specs: ['eigenschaften/erstes-fenster.e2e.mjs', 'jobs/01-a/x.e2e.mjs'],
      global: ['src/main/index.ts', 'src/shared/poll.ts'],
      files: {
        'src/main/setup/plan.ts': [1],
        'src/main/setup/run.ts': [1],
        'src/renderer/src/App.vue': [0]
      }
    })
  })

  it('behandelt eine Spec-Datei mit verlorenen Zahlen als ungemessen, beim Start alle des Workers', () => {
    const lossy = [
      ...records,
      {
        startup: [],
        specs: { 'jobs/02-b/y.e2e.mjs': ['src/main/b.ts'], 'jobs/17-c/z.e2e.mjs': ['src/main/c.ts'] },
        lost: ['jobs/17-c/z.e2e.mjs']
      },
      { startup: [], specs: { 'jobs/16-d/w.e2e.mjs': ['src/main/d.ts'] }, lost: [START] }
    ]
    const impact = buildImpact(lossy, { commit: 'abc', share: 0.8 })
    expect(impact.specs).toEqual(['eigenschaften/erstes-fenster.e2e.mjs', 'jobs/01-a/x.e2e.mjs', 'jobs/02-b/y.e2e.mjs'])
    expect(impact.files['src/main/b.ts']).toEqual([2])
    expect(impact.files['src/main/c.ts']).toBeUndefined()
    expect(impact.files['src/main/d.ts']).toBeUndefined()
  })

  it('liest die Datei wieder und weist Fremdes ab', () => {
    const impact = buildImpact(records, { commit: 'abc', share: 0.8 })
    expect(readImpact(JSON.parse(JSON.stringify(impact)))).toEqual(impact)
    expect(readImpact({ version: 2 })).toBeUndefined()
    expect(readImpact({ ...impact, files: { 'src/x.ts': [7] } })).toBeUndefined()
    expect(readImpact('kaputt')).toBeUndefined()
  })
})

describe('loadImpact', () => {
  it('liest die Datei; fehlt sie oder taugt sie nicht, gibt es keine Zuordnung', () => {
    const dir = mkdtempSync(join(tmpdir(), 'impact-'))
    const impact = { version: 1, commit: 'abc', specs: ['jobs/01-a/x.e2e.mjs'], global: [], files: { 'src/a.ts': [0] } }
    writeFileSync(join(dir, 'gut.json'), JSON.stringify(impact))
    writeFileSync(join(dir, 'kaputt.json'), '{')
    expect(loadImpact(join(dir, 'gut.json'))).toEqual(impact)
    expect(loadImpact(join(dir, 'kaputt.json'))).toBeUndefined()
    expect(loadImpact(join(dir, 'fehlt.json'))).toBeUndefined()
  })
})

describe('impactSpecs', () => {
  const impact = {
    version: 1,
    commit: 'abc',
    specs: ['jobs/01-a/x.e2e.mjs', 'jobs/02-b/y.e2e.mjs', 'jobs/99-weg/w.e2e.mjs'],
    global: ['src/main/index.ts'],
    files: { 'src/main/setup/run.ts': [0, 2], 'src/main/studio/ids.ts': [1] }
  } as const

  it('nennt die gemessenen Specs, dazu jede noch nicht gemessene, ohne gelöschte', () => {
    expect(impactSpecs(impact, 'src/main/setup/run.ts', specs)).toEqual({
      kind: 'files',
      files: ['eigenschaften/erstes-fenster.e2e.mjs', 'jobs/01-a/x.e2e.mjs', 'jobs/17-c/z.e2e.mjs']
    })
  })

  it('fährt für Dateien des Starts alles und kennt Dateien ohne Daten nicht', () => {
    expect(impactSpecs(impact, 'src/main/index.ts', specs)).toEqual({ kind: 'all' })
    expect(impactSpecs(impact, 'src/main/neu.ts', specs)).toEqual({ kind: 'none' })
  })

  describe('in affectedSpecs', () => {
    it('ersetzt für eine Datei ohne Bereich die ganze Stufe durch die gemessenen Specs', () => {
      expect(affectedSpecs(['src/main/setup/run.ts'], specs)).toEqual({ scope: 'all', path: 'src/main/setup/run.ts' })
      expect(affectedSpecs(['src/main/setup/run.ts'], specs, impact)).toEqual({
        scope: 'files',
        files: ['eigenschaften/erstes-fenster.e2e.mjs', 'jobs/01-a/x.e2e.mjs', 'jobs/17-c/z.e2e.mjs']
      })
    })

    it('vereint Messung und Bereich der Tabelle', () => {
      expect(affectedSpecs(['src/main/studio/ids.ts'], specs, impact)).toEqual({
        scope: 'files',
        files: ['eigenschaften/erstes-fenster.e2e.mjs', 'jobs/02-b/y.e2e.mjs', 'jobs/17-c/z.e2e.mjs']
      })
    })

    it('wirkt auch in der Auswahl der CI', () => {
      const timings = Object.fromEntries(specs.map((spec) => [spec, 10]))
      expect(ciSelection(['src/main/setup/run.ts'], specs, timings, impact)).toEqual({
        scope: 'files',
        files: ['eigenschaften/erstes-fenster.e2e.mjs', 'jobs/01-a/x.e2e.mjs', 'jobs/17-c/z.e2e.mjs'],
        parts: 1
      })
    })

    it('was jede Spec trägt, fährt alles, auch wenn die Tabelle einen Bereich kennt', () => {
      const studio = { ...impact, global: ['src/main/studio/watch.ts'] }
      expect(affectedSpecs(['src/main/studio/watch.ts'], specs, studio)).toEqual({
        scope: 'all',
        path: 'src/main/studio/watch.ts'
      })
    })

    it('eine Messung ohne passende Einträge ändert nichts an der Tabelle', () => {
      const empty = { version: 1, commit: 'abc', specs, global: [], files: {} } as const
      for (const path of [
        'src/main/index.ts',
        'src/renderer/src/canvas/flow.ts',
        'docs/x.md',
        'src/main/studio/ids.ts'
      ])
        expect(affectedSpecs([path], specs, empty)).toEqual(affectedSpecs([path], specs))
    })

    it('fällt ohne Eintrag auf die Tabelle zurück und fährt beim Start alles', () => {
      expect(affectedSpecs(['src/main/neu.ts'], specs, impact)).toEqual({ scope: 'all', path: 'src/main/neu.ts' })
      expect(affectedSpecs(['src/main/index.ts'], specs, impact)).toEqual({ scope: 'all', path: 'src/main/index.ts' })
      expect(affectedSpecs(['tests/e2e/support/harness.mjs'], specs, impact)).toEqual({
        scope: 'all',
        path: 'tests/e2e/support/harness.mjs'
      })
    })
  })
})

describe('compareImpact', () => {
  it('zählt, wie viele Dateien in beiden Läufen dieselben Specs haben', () => {
    const base = { version: 1, commit: 'a', specs: ['s1', 's2'], global: ['g'], files: { a: [0], b: [0, 1] } } as const
    const other = {
      version: 1,
      commit: 'b',
      specs: ['s2', 's1'],
      global: ['g'],
      files: { a: [0], b: [0, 1], c: [0] }
    } as const
    expect(compareImpact(base, other)).toEqual({
      files: 3,
      same: 1,
      differing: ['a', 'c'],
      globalOnlyFirst: [],
      globalOnlySecond: []
    })
  })
})

describe('impactRunArgs', () => {
  it('misst nur die erste Stufe: ohne Angabe kommt --stage=fake dazu, sonst führe run.mjs alle Stufen auf dem Messbau', () => {
    expect(impactRunArgs([])).toEqual(['--stage=fake'])
    expect(impactRunArgs(['--files=01,02'])).toEqual(['--stage=fake', '--files=01,02'])
  })

  it('lässt eine angegebene Stufe stehen', () => {
    expect(impactRunArgs(['--stage=fake', '--kern'])).toEqual(['--stage=fake', '--kern'])
  })
})
