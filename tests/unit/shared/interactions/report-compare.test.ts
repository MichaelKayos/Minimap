// Ticket 31: Vergleich zweier Berichtsstände. Jeder Befund bekommt genau einen der fünf Zustände aus fuehrung.md;
// ein fehlender Befund ist nie behoben, nur eine bestandene Prüfung mit genanntem Test belegt eine Behebung. Ein
// verschiedener Prüfumfang wird benannt, statt still verglichen zu werden.
import { describe, expect, it } from 'vitest'
import type { ReportFrame } from '@src/shared/interactions/quick/report'
import { compareReports } from '@src/shared/interactions/report-compare'

const earlier = {
  title: 'Bericht',
  revision: 'r1',
  findings: [
    { id: 'kept', text: 'Bleibt', source: 'src/a.ts' },
    { id: 'edited', text: 'Vorher', source: 'src/b.ts' },
    { id: 'fixed', text: 'Wird behoben', source: 'src/c.ts' },
    { id: 'gone', text: 'Nicht mehr gefunden', source: 'src/d.ts' },
    { id: 'silent', text: 'Kein Wort mehr dazu', source: 'src/e.ts' },
    { id: 'failing', text: 'Test fällt durch', source: 'src/f.ts' }
  ],
  checks: [
    { id: 'old', requirement: 'Nur früher', test: 'old.test.ts', result: 'passed' },
    { id: 'both', requirement: 'In beiden', test: 'both.test.ts', result: 'failed' },
    { id: 'later-ran', requirement: 'Lief erst später', test: 'later.test.ts' }
  ]
} as unknown as ReportFrame

const later = {
  title: 'Bericht',
  revision: 'r2',
  findings: [
    { id: 'kept', text: 'Bleibt', source: 'src/a.ts', revision: 'r1' },
    { id: 'edited', text: 'Nachher', source: 'src/b.ts' },
    { id: 'fresh', text: 'Neu', unverified: true }
  ],
  checks: [
    { id: 'both', requirement: 'In beiden', test: 'both.test.ts' },
    { id: 'later-ran', requirement: 'Lief erst später', test: 'later.test.ts', result: 'passed' },
    { id: 'fix', requirement: 'Behebung', test: 'fix.test.ts', result: 'passed' },
    { id: 'red', requirement: 'Rot', test: 'red.test.ts', result: 'failed' },
    { id: 'new', requirement: 'Nur neu' }
  ],
  rechecked: [{ id: 'fixed', check: 'fix' }, { id: 'gone' }, { id: 'failing', check: 'red' }]
} as unknown as ReportFrame

const compared = compareReports({ version: 1, report: earlier }, { version: 2, report: later })
const stateOf = (id: string) => compared.findings.find((item) => item.id === id)

describe('compareReports: fünf Zustände', () => {
  it('nennt beide Stände mit Fassung und Revision', () => {
    expect(compared.earlier).toEqual({ version: 1, revision: 'r1' })
    expect(compared.later).toEqual({ version: 2, revision: 'r2' })
  })

  it('trennt neu, unverändert, nachweislich behoben, nicht mehr nachweisbar und nicht erneut geprüft', () => {
    expect(compared.findings.map(({ id, state }) => [id, state])).toEqual([
      ['kept', 'unchanged'],
      ['edited', 'unchanged'],
      ['fresh', 'new'],
      ['fixed', 'fixed'],
      ['gone', 'not_reproducible'],
      ['silent', 'not_rechecked'],
      ['failing', 'not_reproducible']
    ])
  })

  it('belegt eine Behebung nur mit der bestandenen Prüfung und nennt sie', () => {
    expect(stateOf('fixed')).toMatchObject({ state: 'fixed', check: 'fix' })
    // Erneut geprüft, aber der genannte Test ist rot: nicht behoben.
    expect(stateOf('failing')).not.toHaveProperty('check')
  })

  it('ein fehlender Befund ohne Wort des neuen Stands ist nie behoben', () => {
    const quiet = compareReports(
      { version: 1, report: earlier },
      { version: 2, report: { ...later, rechecked: [] } as ReportFrame }
    )
    expect(quiet.findings.filter((item) => item.state === 'fixed')).toEqual([])
    expect(quiet.findings.find((item) => item.id === 'fixed')?.state).toBe('not_rechecked')
  })

  it('ein bestandener Test ohne Nennung des Befunds belegt nichts', () => {
    const unnamed = compareReports(
      { version: 1, report: earlier },
      { version: 2, report: { ...later, rechecked: [{ id: 'fixed' }] } as ReportFrame }
    )
    expect(unnamed.findings.find((item) => item.id === 'fixed')?.state).toBe('not_reproducible')
  })

  it('markiert einen weiter vorhandenen Befund mit geändertem Text als überarbeitet, gleiche Revision zählt gleich', () => {
    expect(stateOf('edited')).toMatchObject({ state: 'unchanged', revised: true })
    // Die Revision des Belegs ist im früheren Stand die des Berichts (r1), im neuen ausdrücklich r1: gleich.
    expect(stateOf('kept')).not.toHaveProperty('revised')
  })
})

describe('compareReports: Prüfumfang', () => {
  it('benennt Prüfungen nur eines Stands und Tests, die nur in einem Stand liefen', () => {
    expect(compared.sameScope).toBe(false)
    expect(compared.scope).toEqual({
      earlierOnly: [{ id: 'old', requirement: 'Nur früher' }],
      laterOnly: [
        { id: 'fix', requirement: 'Behebung' },
        { id: 'red', requirement: 'Rot' },
        { id: 'new', requirement: 'Nur neu' }
      ],
      ranEarlierOnly: [{ id: 'both', requirement: 'In beiden' }],
      ranLaterOnly: [{ id: 'later-ran', requirement: 'Lief erst später' }]
    })
  })

  it('gleicher Umfang: alle Listen leer', () => {
    const same = compareReports({ version: 1, report: earlier }, { version: 3, report: earlier })
    expect(same.sameScope).toBe(true)
    expect(same.findings.every((item) => item.state === 'unchanged' && !item.revised)).toBe(true)
  })
})
