// Auswertung eines roten CI-Laufs für `npm run ci:fehler` (testarchitektur/73): Ziel, Läufe, rote Jobs,
// Diagnose-Artefakte und gescheiterte Fälle aus dem JSON-Bericht von Playwright.
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  artifactsFor,
  chooseRuns,
  diagnosticsArtifact,
  failedCases,
  failedJobs,
  formatRun,
  ghFailure,
  headCommit,
  localPath,
  parseTarget,
  reasonText,
  repeatedCases,
  runView,
  unfinishedCases
} from '../../../scripts/lib/ci-failures.mjs'

describe('parseTarget', () => {
  it('liest eine kurze Zahl als Pull Request und eine lange als Lauf', () => {
    expect(parseTarget('68')).toEqual({ kind: 'pr', id: 68 })
    expect(parseTarget('#68')).toEqual({ kind: 'pr', id: 68 })
    expect(parseTarget('50000350955')).toEqual({ kind: 'run', id: 50000350955 })
  })

  it('liest Links auf Pull Request, Lauf und Job', () => {
    expect(parseTarget('https://github.com/o/r/pull/12')).toEqual({ kind: 'pr', id: 12 })
    expect(parseTarget('https://github.com/o/r/actions/runs/123/job/456')).toEqual({ kind: 'run', id: 123 })
  })

  it('meldet ein fehlendes oder unlesbares Ziel als Grund', () => {
    expect(parseTarget(undefined)).toEqual({ reason: 'missing-target' })
    expect(parseTarget('main')).toEqual({ reason: 'invalid-target' })
  })
})

describe('chooseRuns', () => {
  const run = (id: number, workflowName: string, conclusion: string, status = 'completed') => ({
    databaseId: id,
    workflowName,
    status,
    conclusion,
    createdAt: new Date(id * 1000).toISOString()
  })

  it('nimmt je Workflow den letzten Lauf und davon die roten', () => {
    const runs = [run(1, 'Prüfungen', 'failure'), run(2, 'Prüfungen', 'success'), run(3, 'Electron E2E', 'failure')]
    expect(chooseRuns(runs).map((entry) => entry.databaseId)).toEqual([3])
  })

  it('nimmt einen laufenden Lauf mit, denn seine roten Jobs sind schon fertig', () => {
    expect(chooseRuns([run(5, 'Prüfungen', '', 'in_progress')]).map((entry) => entry.databaseId)).toEqual([5])
  })

  it('ergibt nichts, wenn kein Lauf rot ist', () => {
    expect(chooseRuns([run(1, 'Prüfungen', 'success'), run(2, 'Pakete', 'skipped')])).toEqual([])
    expect(chooseRuns(undefined)).toEqual([])
  })

  it('übergeht ungültige Einträge statt abzubrechen', () => {
    expect(chooseRuns([null, 'x', { workflowName: 'ohne ID' }, run(4, 'Prüfungen', 'failure')])).toEqual([
      run(4, 'Prüfungen', 'failure')
    ])
  })
})

describe('failedJobs', () => {
  it('nimmt gescheiterte, abgebrochene und zu lange Jobs', () => {
    const jobs = [
      { name: 'a', conclusion: 'success', databaseId: 1 },
      { name: 'b', conclusion: 'failure', databaseId: 2 },
      { name: 'c', conclusion: 'cancelled', databaseId: 3 },
      { name: 'd', conclusion: 'timed_out', databaseId: 4 },
      { name: 'e', conclusion: 'skipped', databaseId: 5 }
    ]
    expect(failedJobs(jobs).map((job) => job.name)).toEqual(['b', 'c', 'd'])
  })

  it('übergeht Jobs ohne Name oder ID', () => {
    expect(failedJobs([null, { conclusion: 'failure', databaseId: 1 }, { name: 'x', conclusion: 'failure' }])).toEqual(
      []
    )
  })
})

describe('Antworten von gh', () => {
  it('liest den Lauf mit seinen Jobs, sonst undefined', () => {
    const jobs = [{ name: 'b', conclusion: 'failure', databaseId: 2 }]
    expect(runView({ databaseId: 42, workflowName: 'Prüfungen', url: 'u', jobs })).toEqual({
      databaseId: 42,
      workflowName: 'Prüfungen',
      url: 'u',
      jobs
    })
    expect(runView({ databaseId: 42 })).toEqual({ databaseId: 42, jobs: [] })
    expect(runView({ workflowName: 'x' })).toBeUndefined()
  })

  it('liest den Head-Commit eines Pull Requests, sonst undefined', () => {
    expect(headCommit({ headRefOid: 'abc123' })).toBe('abc123')
    expect(headCommit({ headRefOid: 3 })).toBeUndefined()
    expect(headCommit(undefined)).toBeUndefined()
  })
})

describe('diagnosticsArtifact', () => {
  it('ordnet die Jobs der E2E nachts und im Pull Request ihrem Artefakt zu', () => {
    expect(diagnosticsArtifact('macOS / Electron (3/3)')).toBe('electron-e2e-diagnostics-macos-3')
    expect(diagnosticsArtifact('E2E (Linux) / Electron (1/3)')).toBe('electron-e2e-diagnostics-linux-1')
    expect(diagnosticsArtifact('Windows / Weitere Electron-Stufen')).toBe('electron-e2e-diagnostics-windows-stages')
  })

  it('kennt kein Artefakt für andere Jobs', () => {
    expect(diagnosticsArtifact('Unit-Tests, Build und fallow (Linux)')).toBeUndefined()
    expect(diagnosticsArtifact('CI grün')).toBeUndefined()
  })
})

describe('artifactsFor', () => {
  const available = ['e2e-build-linux', 'electron-e2e-diagnostics-linux-1', 'electron-e2e-diagnostics-linux-3']

  it('lädt das Artefakt eines roten E2E-Jobs und nennt die übrigen ohne Artefakt', () => {
    const jobs = [
      { name: 'E2E (Linux) / Electron (3/3)', conclusion: 'failure', databaseId: 7 },
      { name: 'CI grün', conclusion: 'failure', databaseId: 8 }
    ]
    expect(artifactsFor(jobs, available)).toEqual({
      downloads: [{ job: jobs[0], artifacts: ['electron-e2e-diagnostics-linux-3'] }],
      withoutArtifact: [jobs[1]]
    })
  })

  it('nimmt für einen E2E-Job ohne erkennbares System alle Artefakte seines Teils', () => {
    const job = { name: 'Gerät / Electron (1/3)', conclusion: 'failure', databaseId: 9 }
    expect(artifactsFor([job], available).downloads).toEqual([{ job, artifacts: ['electron-e2e-diagnostics-linux-1'] }])
  })
})

describe('localPath', () => {
  const root = join('artifacts', 'ci', '1', 'electron-e2e-diagnostics-macos-3')

  it('übersetzt den Pfad des Runners unter macOS, Linux und Windows in den heruntergeladenen Ordner', () => {
    expect(localPath('/Users/runner/work/Minimap/Minimap/artifacts/e2e/run-x/playwright/fall/trace.zip', root)).toBe(
      join(root, 'run-x', 'playwright', 'fall', 'trace.zip')
    )
    expect(localPath('D:\\a\\Minimap\\Minimap\\artifacts\\e2e\\run-y\\playwright\\fall\\error-context.md', root)).toBe(
      join(root, 'run-y', 'playwright', 'fall', 'error-context.md')
    )
  })

  it('kennt Pfade außerhalb der Protokolle nicht', () => {
    expect(localPath('/tmp/anderswo/trace.zip', root)).toBeUndefined()
    expect(localPath(undefined, root)).toBeUndefined()
  })
})

describe('failedCases', () => {
  const ci = '/Users/runner/work/Minimap/Minimap/artifacts/e2e/run-x/playwright/fall'
  const report = {
    suites: [
      {
        title: 'jobs/16-minimap-einstellen/knopf.e2e.mjs',
        file: 'jobs/16-minimap-einstellen/knopf.e2e.mjs',
        specs: [
          { title: 'grün', line: 3, tests: [{ status: 'expected', results: [{ status: 'passed' }] }] },
          {
            title: 'beendet die App',
            line: 29,
            tests: [
              {
                status: 'unexpected',
                results: [
                  {
                    status: 'failed',
                    errors: [{ message: '\u001b[31mError: Der Hauptprozess endete nicht.\u001b[39m\n\n   at x' }],
                    attachments: [
                      { name: 'error-context', path: `${ci}/error-context.md` },
                      { name: 'error-context', path: `${ci}/error-context.md` },
                      { name: 'trace', path: `${ci}/trace-1.zip` },
                      { name: 'trace', path: `${ci}/trace-2.zip` }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
  const root = 'unten'

  it('nennt je gescheitertem Fall Datei, Zeile, Titel, erste Meldung, Kontext und Traces', () => {
    const local = join(root, 'run-x', 'playwright', 'fall')
    expect(failedCases(report, root)).toEqual([
      {
        file: 'jobs/16-minimap-einstellen/knopf.e2e.mjs',
        line: 29,
        title: 'beendet die App',
        message: 'Error: Der Hauptprozess endete nicht.',
        contexts: [join(local, 'error-context.md')],
        traces: [join(local, 'trace-1.zip'), join(local, 'trace-2.zip')]
      }
    ])
  })

  it('ergibt für einen kaputten Bericht nichts', () => {
    expect(failedCases('{', root)).toEqual([])
    expect(failedCases({ suites: 'x' }, root)).toEqual([])
  })
})

describe('formatRun', () => {
  it('schreibt je Job die Fälle mit Pfaden, ohne Trace den Hinweis darauf, und den Weg zum Protokoll', () => {
    const text = formatRun({
      run: { databaseId: 42, workflowName: 'Electron E2E', url: 'https://example.test/runs/42' },
      jobs: [
        {
          job: { name: 'macOS / Electron (3/3)', databaseId: 7 },
          artifacts: ['electron-e2e-diagnostics-macos-3'],
          cases: [
            {
              file: 'jobs/16/knopf.e2e.mjs',
              line: 29,
              title: 'beendet die App',
              message: 'Error: kaputt',
              contexts: ['a/error-context.md'],
              traces: []
            }
          ]
        },
        { job: { name: 'CI grün', databaseId: 8 }, artifacts: [], cases: [] }
      ]
    })
    expect(text).toContain('Lauf 42 · Electron E2E · https://example.test/runs/42')
    expect(text).toContain('jobs/16/knopf.e2e.mjs:29')
    expect(text).toContain('beendet die App')
    expect(text).toContain('Error: kaputt')
    expect(text).toContain('a/error-context.md')
    expect(text).toContain('Trace: keiner')
    expect(text).toContain('gh run view 42 --job 8 --log-failed')
  })
})

describe('unfinishedCases', () => {
  const entry = (path: string) => ({ id: path, file: 'a.e2e.mjs', title: path, path: `a.e2e.mjs › ${path}` })

  it('nennt aus dem Urteil fehlende, nicht gelaufene und übersprungene Fälle, ungültige Einträge nicht', () => {
    const verdict = {
      listed: 4,
      passed: 0,
      missing: [entry('fehlt'), { id: 'x' }],
      notRun: [entry('nach Abbruch')],
      skipped: [entry('übersprungen')],
      failed: [entry('rot')],
      quarantined: []
    }
    expect(unfinishedCases(verdict)).toEqual([
      { kind: 'missing', path: 'a.e2e.mjs › fehlt' },
      { kind: 'notRun', path: 'a.e2e.mjs › nach Abbruch' },
      { kind: 'skipped', path: 'a.e2e.mjs › übersprungen' }
    ])
    expect(unfinishedCases(undefined)).toEqual([])
    expect(unfinishedCases({ missing: 'kaputt' })).toEqual([])
  })

  it('schreibt die Fälle aus dem Urteil zum Job, mit dem Weg zum Protokoll', () => {
    const text = formatRun({
      run: { databaseId: 42 },
      jobs: [
        {
          job: { name: 'macOS / Electron (2/3)', databaseId: 9 },
          artifacts: ['electron-e2e-diagnostics-macos-2'],
          cases: [],
          unfinished: [
            { kind: 'missing', path: 'a.e2e.mjs › fehlt' },
            { kind: 'notRun', path: 'a.e2e.mjs › nach Abbruch' }
          ]
        }
      ]
    })
    expect(text).toContain('  Fehlt: a.e2e.mjs › fehlt')
    expect(text).toContain('  Nicht gelaufen: a.e2e.mjs › nach Abbruch')
    expect(text).toContain('gh run view 42 --job 9 --log-failed')
    expect(text).not.toContain('Kein gescheiterter Fall')
  })
})

describe('repeatedCases', () => {
  const dir = join('artifacts', 'ci', '1', 'electron-e2e-diagnostics-linux-2', 'run-abc')
  const summary = {
    cases: [
      { path: 'a.e2e.mjs › rot', outcome: 'red', output: 'playwright-fake-2-wiederholung-1' },
      { path: 'a.e2e.mjs › wackelt', outcome: 'flaky', output: 'playwright-fake-2-wiederholung-2' },
      { path: 'kaputt' }
    ]
  }

  it('nennt je wiederholten Fall Ergebnis, Kontext und Trace aus seinem Ordner', () => {
    const files = [
      'playwright-fake-2-wiederholung-1/a-rot/error-context.md',
      'playwright-fake-2-wiederholung-1/a-rot/trace.zip',
      'playwright-fake-2/a-rot/error-context.md',
      'fake-2-wiederholung.json'
    ]
    expect(repeatedCases(summary, dir, files)).toEqual([
      {
        path: 'a.e2e.mjs › rot',
        outcome: 'red',
        contexts: [join(dir, 'playwright-fake-2-wiederholung-1/a-rot/error-context.md')],
        traces: [join(dir, 'playwright-fake-2-wiederholung-1/a-rot/trace.zip')]
      },
      { path: 'a.e2e.mjs › wackelt', outcome: 'flaky', contexts: [], traces: [] }
    ])
  })

  it('liest Pfade mit Rückstrichen und ergibt für eine kaputte Zusammenfassung nichts', () => {
    const files = ['playwright-fake-2-wiederholung-1\\a-rot\\trace-1.zip']
    expect(repeatedCases(summary, dir, files)[0]?.traces).toEqual([
      join(dir, 'playwright-fake-2-wiederholung-1\\a-rot\\trace-1.zip')
    ])
    expect(repeatedCases('{', dir, files)).toEqual([])
  })

  it('schreibt die Wiederholung zum Job', () => {
    const text = formatRun({
      run: { databaseId: 42 },
      jobs: [
        {
          job: { name: 'Linux / Electron (2/3)', databaseId: 9 },
          artifacts: ['electron-e2e-diagnostics-linux-2'],
          cases: [{ file: 'a.e2e.mjs', line: 3, title: 'rot', message: 'Error: x', contexts: [], traces: [] }],
          repeats: [
            { path: 'a.e2e.mjs › rot', outcome: 'red', contexts: ['w/error-context.md'], traces: ['w/trace.zip'] },
            { path: 'a.e2e.mjs › wackelt', outcome: 'flaky', contexts: [], traces: [] }
          ]
        }
      ]
    })
    expect(text).toContain('    Trace: keiner im ersten Durchgang, siehe Wiederholung')
    expect(text).toContain('  Einzeln mit Trace wiederholt (nur zur Diagnose):')
    expect(text).toContain('    Auch einzeln rot: a.e2e.mjs › rot')
    expect(text).toContain('      Kontext: w/error-context.md')
    expect(text).toContain('      Trace: w/trace.zip (npx playwright show-trace <pfad>)')
    expect(text).toContain('    Wackelt (einzeln grün, ohne Trace): a.e2e.mjs › wackelt')
  })
})

describe('ghFailure', () => {
  it('unterscheidet fehlendes gh, fehlende Anmeldung, Unbekanntes und Übriges', () => {
    expect(ghFailure({ code: 'ENOENT', status: null, stderr: '' })).toBe('gh-missing')
    expect(ghFailure({ status: 1, stderr: 'You are not logged into any GitHub hosts. Run gh auth login' })).toBe(
      'not-logged-in'
    )
    expect(ghFailure({ status: 1, stderr: 'HTTP 404: Not Found' })).toBe('not-found')
    expect(ghFailure({ status: 1, stderr: 'no pull requests found for branch' })).toBe('not-found')
    expect(ghFailure({ status: 1, stderr: 'GraphQL: Could not resolve to a PullRequest' })).toBe('not-found')
    expect(ghFailure({ status: 1, stderr: 'boom' })).toBe('gh-failed')
  })

  it('hat für jeden Grund eine Meldung', () => {
    for (const reason of [
      'gh-missing',
      'not-logged-in',
      'not-found',
      'gh-failed',
      'missing-target',
      'invalid-target'
    ] as const)
      expect(reasonText(reason)).toMatch(/\S/)
  })
})
