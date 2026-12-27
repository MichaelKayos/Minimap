// Auswertung des nächtlichen Flake-Laufs (`scripts/measure/flakes.mjs`, testing/62) an kleinen Playwright-Berichten.
import { describe, expect, it } from 'vitest'
import {
  firstLine,
  flakeList,
  flakeMarkdown,
  outcomesOf,
  reportFile,
  runCount,
  splitFailures
} from '../../../scripts/lib/flakes.mjs'

type Status = 'expected' | 'unexpected' | 'flaky' | 'skipped'

function report(cases: { title: string; status: Status; message?: string; project?: string }[]) {
  return {
    suites: [
      {
        // Wie Playwright unter Windows: der Titel mit `\\`, das Feld `file` mit `/`.
        title: 'fake\\15-tastatur.e2e.mjs',
        file: 'fake/15-tastatur.e2e.mjs',
        specs: [],
        suites: [
          {
            title: 'Tastatur',
            file: 'fake\\15-tastatur.e2e.mjs',
            specs: cases.map(({ title, status, message, project }) => ({
              title,
              file: 'fake\\15-tastatur.e2e.mjs',
              tests: [
                {
                  status,
                  projectName: project ?? '',
                  results: [{ status: message ? 'failed' : 'passed', ...(message ? { error: { message } } : {}) }]
                }
              ]
            }))
          }
        ]
      }
    ]
  }
}

const red = '\u001b[31mTimed out 10000ms waiting for expect(locator).toBeVisible()\u001b[39m\n\nLocator: h1'

describe('Fälle eines Berichts', () => {
  it('nennt Projekt, Datei und Gruppe, zählt übersprungene nicht und nimmt die erste Zeile der Meldung', () => {
    const outcomes = outcomesOf(
      report([
        { title: 'grün', status: 'expected' },
        { title: 'rot', status: 'unexpected', message: red, project: 'webkit' },
        { title: 'aus', status: 'skipped' }
      ])
    )
    const file = 'fake/15-tastatur.e2e.mjs'
    expect(outcomes).toEqual([
      { key: `${file} › Tastatur › grün`, file, title: 'Tastatur › grün', project: '', failed: false, error: '' },
      {
        key: 'webkit › fake/15-tastatur.e2e.mjs › Tastatur › rot',
        file,
        title: 'Tastatur › rot',
        project: 'webkit',
        failed: true,
        error: 'Timed out 10000ms waiting for expect(locator).toBeVisible()'
      }
    ])
  })

  it('zählt einen Fall mit Wiederholung (flaky) als gescheitert und liest auch errors[]', () => {
    const flaky = report([{ title: 'wackelt', status: 'flaky' }])
    flaky.suites[0]!.suites[0]!.specs[0]!.tests[0]!.results = [
      { status: 'failed', errors: [{ message: 'erst rot' }] }
    ] as never
    expect(outcomesOf(flaky)).toMatchObject([
      { key: 'fake/15-tastatur.e2e.mjs › Tastatur › wackelt', failed: true, error: 'erst rot' }
    ])
  })

  it.each([undefined, null, {}, [], 'text', { suites: 'kaputt' }, { suites: [null, { specs: [{}] }] }])(
    'liefert aus einem leeren oder kaputten Bericht (%j) keine Fälle',
    (broken) => {
      expect(outcomesOf(broken)).toEqual([])
    }
  )
})

describe('Flake-Liste', () => {
  const runs = (group: string, ...statuses: Status[]) =>
    statuses.map((status, index) => ({
      group,
      run: index + 1,
      report: report([
        {
          title: 'Sessions sichtbar',
          status,
          ...(status === 'unexpected' ? { message: `Fehler in ${index + 1}` } : {})
        },
        { title: 'stabil', status: 'expected' }
      ])
    }))

  it('zählt Läufe und Fehler je Fall, die gescheiterten zuerst, mit der ersten Meldung', () => {
    const list = flakeList([...runs('fake', 'expected', 'unexpected', 'unexpected')], { fake: 3 })
    expect(list.broken).toEqual([])
    const file = 'fake/15-tastatur.e2e.mjs'
    expect(list.tests).toEqual([
      {
        group: 'fake',
        key: `${file} › Tastatur › Sessions sichtbar`,
        file,
        title: 'Tastatur › Sessions sichtbar',
        project: '',
        runs: 3,
        failures: 2,
        firstError: 'Fehler in 2'
      },
      {
        group: 'fake',
        key: `${file} › Tastatur › stabil`,
        file,
        title: 'Tastatur › stabil',
        project: '',
        runs: 3,
        failures: 0,
        firstError: ''
      }
    ])
  })

  it('trennt Fälle, die in jedem Durchgang scheitern, von wackelnden', () => {
    const list = flakeList(runs('fake', 'unexpected', 'unexpected'), { fake: 2 })
    expect(splitFailures(list.tests).failing.map(({ title }) => title)).toEqual(['Tastatur › Sessions sichtbar'])
    const shaky = flakeList(runs('fake', 'expected', 'unexpected'), { fake: 2 })
    expect(splitFailures(shaky.tests)).toMatchObject({ failing: [], flaky: [{ failures: 1, runs: 2 }] })
  })

  it('nennt fehlende und leere Berichte als Durchgänge ohne Bericht, statt sie als grün zu zählen', () => {
    const list = flakeList([...runs('fake', 'expected'), { group: 'web', run: 2, report: {} }], { fake: 2, web: 2 })
    expect(list.broken).toEqual([
      { group: 'fake', run: 2 },
      { group: 'web', run: 1 },
      { group: 'web', run: 2 }
    ])
    expect(list.tests.every((test) => test.runs === 1)).toBe(true)
  })

  it('hält Gruppen getrennt, auch bei gleichem Titel', () => {
    const list = flakeList([...runs('fake', 'unexpected'), ...runs('web', 'expected')], { fake: 1, web: 1 })
    expect(list.tests.map(({ group, failures }) => [group, failures])).toEqual([
      ['fake', 1],
      ['fake', 0],
      ['web', 0],
      ['web', 0]
    ])
  })
})

const entry = (key: string, runs: number, failures: number, firstError = '') => ({
  group: key.startsWith('chromium') ? 'web' : 'fake',
  key,
  file: 'a.web.mjs',
  title: key,
  project: '',
  runs,
  failures,
  firstError
})

describe('Zusammenfassung', () => {
  it('zeigt nur gescheiterte Fälle, „scheitert immer“ getrennt von „wackelt“, und maskiert Striche und Umbrüche', () => {
    const markdown = flakeMarkdown('windows', {
      tests: [
        entry('chromium › a.web.mjs › x | y', 5, 1, 'a|b\nc'),
        entry('chromium › a.web.mjs › grün', 5, 0),
        entry('ohne Meldung', 5, 2),
        entry('immer rot', 5, 5, 'kaputt')
      ],
      broken: [{ group: 'fake', run: 4 }]
    })
    expect(markdown).toBe(
      [
        '## Flake-Liste windows',
        '',
        '3 von 4 Fällen scheiterten mindestens einmal.',
        '',
        '### Scheitert immer',
        '',
        'In jedem Durchgang rot: ein Fehler, kein Flake.',
        '',
        '| Gruppe | Fall | Fehler | Läufe | Erste Meldung |',
        '| --- | --- | --- | --- | --- |',
        '| fake | immer rot | 5 | 5 | kaputt |',
        '',
        '### Wackelt',
        '',
        '| Gruppe | Fall | Fehler | Läufe | Erste Meldung |',
        '| --- | --- | --- | --- | --- |',
        '| web | chromium › a.web.mjs › x \\| y | 1 | 5 | a\\|b c |',
        '| fake | ohne Meldung | 2 | 5 | – |',
        '',
        'Durchgänge ohne Bericht oder ohne Fälle (Abbruch, Build, Start der App):',
        '- fake, Durchgang 4',
        ''
      ].join('\n')
    )
  })

  it('spricht bei einem gescheiterten Fall in der Einzahl', () => {
    const tests = [entry('a', 5, 1, 'rot')]
    expect(flakeMarkdown('macos', { tests, broken: [] })).toContain('1 von 1 Fällen scheiterte mindestens einmal.')
  })

  it('meldet einen Lauf ohne Fehler in einem Satz', () => {
    const tests = [entry('a', 5, 0)]
    expect(flakeMarkdown('macos', { tests, broken: [] })).toBe(
      '## Flake-Liste macos\n\nKein Fall scheiterte (1 Fälle).\n'
    )
  })
})

describe('Eingaben', () => {
  it.each([
    ['5', 5],
    ['1', 1],
    ['9999', 9999],
    ['0', undefined],
    ['', undefined],
    ['-1', undefined],
    ['2.5', undefined],
    ['10000', undefined],
    [undefined, undefined]
  ])('liest die Zahl der Durchgänge %j als %j', (value, expected) => {
    expect(runCount(value)).toBe(expected)
  })

  it('erkennt Berichtsnamen nach Gruppe und Durchgang', () => {
    expect(reportFile('fake-3.json')).toEqual({ group: 'fake', run: 3 })
    expect(reportFile('web-12.json')).toEqual({ group: 'web', run: 12 })
    expect(reportFile('fake-0.json')).toBeUndefined()
    expect(reportFile('fake-result.json')).toBeUndefined()
  })

  it('kürzt lange Meldungen und nimmt keine Nicht-Texte', () => {
    expect(firstLine('x'.repeat(300))).toHaveLength(200)
    expect(firstLine('x'.repeat(300)).endsWith('…')).toBe(true)
    expect(firstLine(undefined)).toBe('')
    expect(firstLine('\n\n  zweite  \n')).toBe('zweite')
  })
})
