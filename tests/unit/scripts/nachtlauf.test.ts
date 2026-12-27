// Roter Nachtlauf als GitHub-Issue (scripts/lib/nachtlauf.mjs, testarchitektur/66): Fälle aus Berichten, Schlüssel,
// Issue-Text und der Plan, welches Issue neu entsteht und welches einen Kommentar bekommt.
import { describe, expect, it } from 'vitest'
import {
  caseKey,
  findingsFromE2E,
  findingsFromFlakes,
  findingsFromJobs,
  findingsFromReports,
  issueBody,
  issueKey,
  commentsFrom,
  issueTitle,
  GROUP_MIN,
  messageSignature,
  jobsFrom,
  openIssuesFrom,
  runInfoFrom,
  planIssues,
  stageOf,
  systemOf,
  type Finding,
  type RunInfo
} from '../../../scripts/lib/nachtlauf.mjs'
import { parseJson } from '../../../scripts/lib/ci-failures.mjs'

const file = 'jobs/16-minimap-einstellen/knopf-schliessen-beendet.e2e.mjs'
const title = 'Minimap einstellen › Knopf Schließen › beendet die App'

/** Ein Playwright-Bericht mit einem Fall, wie die E2E-Stufe ihn schreibt (Datei als oberste Gruppe). */
function result(status: 'expected' | 'unexpected', path = file) {
  return {
    suites: [
      {
        title: path,
        file: path,
        specs: [],
        suites: [
          {
            title: 'Minimap einstellen',
            file: path,
            specs: [],
            suites: [
              {
                title: 'Knopf Schließen',
                file: path,
                specs: [
                  {
                    title: 'beendet die App',
                    file: path,
                    tests: [
                      { status, projectName: '', results: [{ error: { message: 'Error: nicht beendet\n  at x' } }] }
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
}

const run = (id = '50000350955', attempt = '1'): RunInfo => ({
  id,
  attempt,
  url: `https://github.com/o/r/actions/runs/${id}`,
  workflow: 'Electron E2E',
  date: '2026-12-17'
})

describe('Schlüssel und Namen', () => {
  it('bildet den Schlüssel aus Datei und Titelpfad, gleich unter Windows', () => {
    expect(caseKey(file, title)).toMatch(/^[0-9a-f]{12}$/)
    expect(caseKey(file.replace(/\//g, '\\'), title)).toBe(caseKey(file, title))
    expect(caseKey(file, `${title} 2`)).not.toBe(caseKey(file, title))
  })

  it.each([
    ['electron-e2e-diagnostics-macos-3', 'macOS'],
    ['flakes-linux', 'Linux'],
    ['Windows / Electron (2/3)', 'Windows'],
    ['Rauchtest im Browser (macOS)', 'macOS'],
    ['Plattform (windows)', 'Windows'],
    ['Unit-Tests, Build und fallow (Linux)', 'Linux'],
    ['ESLint', '']
  ])('liest das System aus %j', (name, system) => {
    expect(systemOf(name)).toBe(system)
  })

  it('liest die Stufe aus dem Namen eines Berichts', () => {
    expect(stageOf('fake-3-result.json')).toBe('fake')
    expect(stageOf('real-verdict.json')).toBe('real')
    expect(stageOf('fake-3-list.json')).toBe('')
    expect(stageOf('flakes-linux.json')).toBe('')
  })
})

describe('Fälle aus Berichten', () => {
  const meta = { workflow: 'Electron E2E', system: 'macOS', stage: 'fake' }

  it('nimmt aus dem Bericht ohne Urteil die gescheiterten Fälle mit erster Meldung', () => {
    expect(findingsFromE2E({ result: result('unexpected') }, meta)).toEqual([
      {
        key: caseKey(file, title),
        label: `${file} › ${title}`,
        short: 'knopf-schliessen-beendet.e2e.mjs › beendet die App',
        workflow: 'Electron E2E',
        system: 'macOS',
        detail: 'Stufe fake',
        message: 'Error: nicht beendet'
      }
    ])
    expect(findingsFromE2E({ result: result('expected') }, meta)).toEqual([])
  })

  it('nimmt aus dem Urteil gescheiterte und übersprungene Fälle, mit demselben Schlüssel wie aus dem Bericht', () => {
    const windows = file.replace(/\//g, '\\')
    const entry = (name: string) => ({
      id: 'x',
      file: windows,
      title: name,
      path: `${windows} › Minimap einstellen › Knopf Schließen › ${name}`
    })
    const verdict = { failed: [entry('beendet die App')], skipped: [entry('anderer Fall')], missing: [entry('fehlt')] }
    const found = findingsFromE2E({ result: result('unexpected'), verdict }, meta)
    expect(found.map(({ key, message }) => [key, message])).toEqual([
      [caseKey(file, title), 'Error: nicht beendet'],
      [caseKey(file, 'Minimap einstellen › Knopf Schließen › anderer Fall'), 'übersprungen (test.skip)']
    ])
  })

  it('überspringt ungültige Einträge im Urteil, statt abzubrechen; der rote Job meldet sich dann selbst', () => {
    const verdict = {
      failed: [{ id: 'x', file, path: 'anderer Pfad' }, { id: 'y', title: 'ohne Datei' }, null, 'kaputt'],
      skipped: 'keine Liste'
    }
    expect(() => findingsFromE2E({ verdict }, meta)).not.toThrow()
    expect(findingsFromE2E({ verdict }, meta)).toEqual([])
    const { covered } = findingsFromReports(
      [{ path: 'electron-e2e-diagnostics-macos-2/fake-2-verdict.json', data: verdict }],
      'Electron E2E'
    )
    const job = { name: 'macOS / Electron (2/3)', conclusion: 'failure', steps: [{ name: 'x', conclusion: 'failure' }] }
    expect(findingsFromJobs([job], 'Electron E2E', covered)).toHaveLength(1)
  })

  it('übergeht ungültige Einträge der Flake-Liste', () => {
    const list = { system: 'linux', tests: [null, { file, title, failures: 'viele', runs: 5, group: 'web' }] }
    expect(findingsFromFlakes(list, 'Flake-Lauf')).toEqual([])
    expect(findingsFromFlakes({ system: 3, tests: 'kaputt' }, 'Flake-Lauf')).toEqual([])
  })

  it('liest die Berichte je Artefakt und nennt die Artefakte, deren Berichte Fälle haben', () => {
    const { findings, covered } = findingsFromReports(
      [
        { path: 'electron-e2e-diagnostics-macos-1/fake-1-result.json', data: result('unexpected') },
        { path: 'electron-e2e-diagnostics-macos-2/fake-2-result.json', data: {} },
        { path: 'electron-e2e-diagnostics-macos-2/fake-2-verdict.json', data: { failed: [], skipped: [] } },
        { path: 'flakes-linux/flakes-linux.json', data: { system: 'linux', tests: [] } },
        { path: 'electron-e2e-diagnostics-macos-1/fake-1-list.json', data: {} }
      ],
      'Electron E2E'
    )
    expect(findings.map(({ system, detail }) => [system, detail])).toEqual([['macOS', 'Stufe fake']])
    expect([...covered]).toEqual(['electron-e2e-diagnostics-macos-1'])
  })

  it('trennt in der Flake-Liste „scheitert immer“ von „wackelt“ und übergeht grüne und alte Einträge', () => {
    const entry = (failures: number, project = '') => ({
      group: 'web',
      key: 'k',
      file,
      title,
      project,
      runs: 5,
      failures,
      firstError: 'rot'
    })
    const list = {
      system: 'linux',
      tests: [entry(5, 'webkit'), entry(2), entry(0), { group: 'fake', key: 'alt', runs: 5, failures: 5 }]
    }
    expect(findingsFromFlakes(list, 'Flake-Lauf').map(({ system, detail }) => [system, detail])).toEqual([
      ['Linux', 'Gruppe web, scheitert immer (5 von 5), Projekt webkit'],
      ['Linux', 'Gruppe web, wackelt (2 von 5)']
    ])
    expect(findingsFromFlakes(undefined, 'Flake-Lauf')).toEqual([])
  })
})

describe('Rote Jobs ohne Fall', () => {
  const step = (name: string, conclusion: string) => ({ name, conclusion })
  const jobs = [
    { name: 'CI grün', conclusion: 'failure', steps: [step('Tor', 'failure')] },
    { name: 'Entwurf grün', conclusion: 'failure', steps: [step('Tor', 'failure')] },
    { name: 'Plattform (macos)', conclusion: 'failure', steps: [] },
    { name: 'macOS / Electron (3/3)', conclusion: 'failure', steps: [step('Prüfe Electron', 'failure')] },
    { name: 'Windows / Electron (1/3)', conclusion: 'failure', steps: [step('Prüfe Electron', 'failure')] },
    { name: 'Unit-Tests, Build und fallow (Linux)', conclusion: 'failure', steps: [step('npm test', 'failure')] },
    { name: 'Linux / Paket', conclusion: 'success', steps: [step('Bau', 'success')] }
  ]

  it('nennt rote Jobs mit Schritten, ohne Tor und ohne E2E-Jobs, deren eigener Bericht Fälle nennt', () => {
    const found = findingsFromJobs(jobs, 'Electron E2E', new Set(['electron-e2e-diagnostics-macos-3']))
    expect(found.map(({ label, system, message }) => [label, system, message])).toEqual([
      ['Electron E2E › Windows / Electron', 'Windows', 'Schritt „Prüfe Electron“ scheiterte'],
      ['Electron E2E › Unit-Tests, Build und fallow (Linux)', 'Linux', 'Schritt „npm test“ scheiterte']
    ])
  })

  it('meldet einen abgebrochenen Teil, auch wenn ein anderer Teil desselben Systems Fälle hat', () => {
    const shards = [
      { name: 'macOS / Electron (1/3)', conclusion: 'failure', steps: [step('Prüfe Electron', 'failure')] },
      { name: 'macOS / Electron (2/3)', conclusion: 'cancelled', steps: [step('Prüfe Electron', 'cancelled')] },
      { name: 'Flakes (linux)', conclusion: 'failure', steps: [step('Durchgänge', 'failure')] }
    ]
    const covered = new Set(['electron-e2e-diagnostics-macos-1', 'flakes-linux'])
    expect(findingsFromJobs(shards, 'Electron E2E', covered).map(({ detail }) => detail)).toEqual([
      'Job „macOS / Electron (2/3)“'
    ])
  })

  it('meldet Jobs aus einem aufgerufenen Workflow, auch wenn dasselbe System E2E-Berichte hat (testarchitektur/105)', () => {
    const jobs = ['Volle Unit-Tests Windows / Plattform-Tests (windows, 1/2)', 'Prüfungen / Plattform (macos)'].map(
      (name) => ({
        name,
        conclusion: 'failure',
        steps: [step('x', 'failure')]
      })
    )
    const covered = new Set([
      'electron-e2e-diagnostics-windows-1',
      'electron-e2e-diagnostics-macos-1',
      'flakes-windows'
    ])
    expect(findingsFromJobs(jobs, 'Flake-Lauf', covered).map(({ label, system }) => [label, system])).toEqual([
      ['Flake-Lauf › Volle Unit-Tests Windows / Plattform-Tests (windows)', 'Windows'],
      ['Flake-Lauf › Prüfungen / Plattform (macos)', 'macOS']
    ])
  })

  it('gibt jedem Teil eines Jobs denselben Schlüssel', () => {
    const shards = [1, 2].map((shard) => ({
      name: `Linux / Electron (${shard}/3)`,
      conclusion: 'failure',
      steps: [step('x', 'failure')]
    }))
    const [first, second] = findingsFromJobs(shards, 'Prüfungen', new Set())
    expect(first?.key).toBe(second?.key)
  })

  it('zählt abgebrochene und zu lange Jobs wie gescheiterte', () => {
    const red = ['cancelled', 'timed_out', 'skipped'].map((conclusion) => ({
      name: `Job ${conclusion}`,
      conclusion,
      steps: [step('x', conclusion)]
    }))
    expect(findingsFromJobs(red, 'Prüfungen', new Set()).map(({ label }) => label)).toEqual([
      'Prüfungen › Job cancelled',
      'Prüfungen › Job timed_out'
    ])
  })

  it.each([
    ['Unit-Tests (Linux, 1/3)', 'Unit-Tests (Linux, 2/3)', 'Prüfungen › Unit-Tests (Linux)'],
    ['Plattform-Tests (windows, 1/2)', 'Plattform-Tests (windows, 2/2)', 'Prüfungen › Plattform-Tests (windows)']
  ])('nimmt die Teilnummer auch innerhalb der Klammer aus dem Schlüssel: %j', (one, other, label) => {
    const red = [one, other].map((name) => ({ name, conclusion: 'failure', steps: [step('x', 'failure')] }))
    const [first, second] = findingsFromJobs(red, 'Prüfungen', new Set())
    expect(first?.label).toBe(label)
    expect(first?.key).toBe(second?.key)
  })
})

describe('Issues planen', () => {
  const finding = (system: string, detail = 'Stufe fake'): Finding => ({
    key: caseKey(file, title),
    label: `${file} › ${title}`,
    short: 'knopf-schliessen-beendet.e2e.mjs › beendet die App',
    workflow: 'Electron E2E',
    system,
    detail,
    message: 'Error: nicht beendet'
  })

  it('legt je Schlüssel ein Issue an, mit allen Systemen, Schlüssel und Lauf im Text', () => {
    const actions = planIssues([finding('macOS'), finding('Windows'), finding('macOS')], [], run())
    expect(actions).toHaveLength(1)
    const [action] = actions
    if (action?.action !== 'create') throw new Error('erwartet: create')
    expect(action.title).toBe('Nachtlauf rot: knopf-schliessen-beendet.e2e.mjs › beendet die App')
    expect(issueKey(action.body)).toBe(caseKey(file, title))
    expect(action.body).toContain(
      `## Was passiert\n\nIm Nachtlauf (Electron E2E, macOS, Windows) scheitert ${file} › ${title}: Error: nicht beendet\n`
    )
    expect(action.body).toContain(
      '- 2026-12-17, Windows, Stufe fake, [Lauf 50000350955, Versuch 1](https://github.com/o/r/actions/runs/50000350955): Error: nicht beendet'
    )
  })

  it('ergänzt ein offenes Issue als Kommentar und meldet denselben Lauf nicht zweimal', () => {
    const open = [{ number: 7, body: issueBody([finding('macOS')], run()), comments: [] }]
    expect(planIssues([finding('macOS')], open, run())).toEqual([])
    const second = planIssues([finding('macOS')], open, run('50100000000'))
    expect(second).toEqual([
      { action: 'comment', key: caseKey(file, title), number: 7, body: expect.stringContaining('Lauf 50100000000') }
    ])
    const commented = [{ ...open[0]!, comments: [{ body: second[0]!.body }] }]
    expect(planIssues([finding('macOS')], commented, run('50100000000'))).toEqual([])
    expect(planIssues([finding('macOS')], commented, run('50100000000', '2'))).toHaveLength(1)
  })

  /** Viele Fälle mit derselben Meldung, wie nach einem Start, der an der Sperre aufs Profil scheitert. */
  const launchFailures = (count: number, message = 'Error: electron.launch: Process failed to launch!'): Finding[] =>
    Array.from({ length: count }, (_, index) => ({
      key: caseKey(`jobs/${index}.e2e.mjs`, 'Fall'),
      label: `jobs/${index}.e2e.mjs › Fall`,
      short: `${index}.e2e.mjs › Fall`,
      workflow: 'Electron E2E',
      system: 'Windows',
      detail: 'Stufe fake',
      message
    }))

  it('legt für viele neue Fälle mit derselben Meldung ein Issue an statt eines je Fall (testarchitektur/86)', () => {
    const actions = planIssues([...launchFailures(GROUP_MIN + 2), finding('macOS')], [], run())
    expect(actions.map((one) => one.action)).toEqual(['create', 'create'])
    const [grouped, single] = actions
    if (grouped?.action !== 'create' || single?.action !== 'create') throw new Error('erwartet: create')
    expect(grouped.title).toBe('Nachtlauf rot: 7 Fälle mit „Error: electron.launch: Process failed to launch!“')
    expect(grouped.body).toContain('scheitern 7 Fälle mit derselben Meldung')
    expect(grouped.body).toContain('## Fälle\n\n- jobs/0.e2e.mjs › Fall\n')
    expect(grouped.body).toContain('## Läufe')
    expect(single.key).toBe(caseKey(file, title))
  })

  it('ergänzt das Issue für viele Fälle im nächsten Lauf, auch mit anderen Fällen derselben Meldung', () => {
    const [first] = planIssues(launchFailures(GROUP_MIN), [], run())
    if (first?.action !== 'create') throw new Error('erwartet: create')
    const open = [{ number: 9, body: first.body, comments: [] }]
    const next = planIssues(launchFailures(GROUP_MIN + 3).slice(3), open, run('50100000000'))
    expect(next).toEqual([{ action: 'comment', key: first.key, number: 9, body: expect.stringContaining('5 Fälle:') }])
    expect(planIssues(launchFailures(GROUP_MIN), open, run())).toEqual([])
  })

  it('bündelt unter der Schwelle nicht, und ein Fall mit eigenem offenen Issue bleibt dort', () => {
    expect(planIssues(launchFailures(GROUP_MIN - 1), [], run())).toHaveLength(GROUP_MIN - 1)
    const failures = launchFailures(GROUP_MIN)
    const open = [{ number: 3, body: issueBody([failures[0]!], run('1')), comments: [] }]
    const actions = planIssues(failures, open, run())
    expect(actions.filter((one) => one.action === 'comment').map((one) => one.number)).toEqual([3])
    expect(actions.filter((one) => one.action === 'create')).toHaveLength(GROUP_MIN - 1)
  })

  it('fasst Meldungen, die sich nur in Zahlen unterscheiden, zusammen', () => {
    expect(messageSignature('Test timeout of 30000ms exceeded.\n  at x')).toBe('Test timeout of Nms exceeded.')
    expect(messageSignature('')).toBe('')
  })

  it('kürzt lange Titel', () => {
    expect(issueTitle({ ...finding('macOS'), short: 'x'.repeat(300) })).toHaveLength(200)
  })
})

describe('Ausgabe von gh lesen', () => {
  it('liest den Lauf, ohne Versuch den letzten, und lehnt eine unbrauchbare Antwort ab', () => {
    const info = {
      name: 'Electron E2E',
      run_attempt: 2,
      html_url: 'https://github.com/o/r/actions/runs/5',
      created_at: '2026-12-17T03:00:00Z'
    }
    expect(runInfoFrom(info, '5', undefined)).toEqual({
      id: '5',
      attempt: '2',
      url: 'https://github.com/o/r/actions/runs/5',
      workflow: 'Electron E2E',
      date: '2026-12-17'
    })
    expect(runInfoFrom(info, '5', '1')?.attempt).toBe('1')
    expect(runInfoFrom({ name: 'x' }, '5', undefined)).toBeUndefined()
    expect(runInfoFrom(parseJson('{kaputt'), '5', undefined)).toBeUndefined()
  })

  it('liest Jobs zeilenweise und übergeht unlesbare Zeilen', () => {
    const text = [
      JSON.stringify({
        name: 'Linux / Electron (1/3)',
        conclusion: 'failure',
        steps: [{ name: 'x', conclusion: 'failure' }]
      }),
      '{kaputt',
      JSON.stringify({ conclusion: 'failure' }),
      JSON.stringify({ name: 'Wartet', conclusion: null, steps: null }),
      ''
    ].join('\n')
    expect(jobsFrom(text)).toEqual([
      { name: 'Linux / Electron (1/3)', conclusion: 'failure', steps: [{ name: 'x', conclusion: 'failure' }] },
      { name: 'Wartet', conclusion: null, steps: [] }
    ])
  })

  it('liest offene Issues mit leerem Text statt null und übergeht Zeilen ohne Nummer', () => {
    const text = [JSON.stringify({ number: 3, body: null }), JSON.stringify({ body: 'x' }), 'null'].join('\n')
    expect(openIssuesFrom(text)).toEqual([{ number: 3, body: '' }])
    expect(commentsFrom([JSON.stringify({ body: 'a' }), JSON.stringify({ body: 7 })].join('\n'))).toEqual([
      { body: 'a' },
      { body: '' }
    ])
  })
})
