// Eingriffe des Gerüsts im Nachtlauf (scripts/lib/nachtlauf-eingriffe.mjs, testarchitektur/96): jeder im Bericht, gehäufte als Issue.
import { describe, expect, it } from 'vitest'
import {
  findingsFromInterventions,
  interventionMarkdown,
  interventionsFromReports
} from '../../../scripts/lib/nachtlauf-eingriffe.mjs'
import { findingsFromReports, issueBody, issueTitle, planIssues } from '../../../scripts/lib/nachtlauf.mjs'

const retry = (during: string, ms = 30000) =>
  `App-Start lief in die Frist und wird einmal wiederholt: electron.launch: Timeout ${ms}ms exceeded. (bei: ${during})`
const verdict = (...interventions: string[]) => ({ failed: [], skipped: [], interventions })
const kind = 'App-Start lief in die Frist und wird einmal wiederholt'
const run = { id: '1', attempt: '1', url: 'https://x/1', workflow: 'Flake-Lauf', date: '2026-12-23' }

describe('interventionsFromReports', () => {
  it('liest System, Stufe oder Durchgang, Art und Fall aus den Urteilen beider Läufe', () => {
    const found = interventionsFromReports([
      {
        path: 'electron-e2e-diagnostics-macos-2/fake-2-verdict.json',
        data: verdict(retry('a.e2e.mjs › A (mit Klammer)'))
      },
      { path: 'flakes-windows/fake-3-eingriffe.json', data: verdict('Der Prozess endete nicht binnen 20 s.') }
    ])
    expect(found).toEqual([
      {
        system: 'macOS',
        detail: 'Stufe fake',
        kind,
        message: `${kind}: electron.launch: Timeout 30000ms exceeded.`,
        during: 'a.e2e.mjs › A (mit Klammer)'
      },
      {
        system: 'Windows',
        detail: 'Stufe fake, Durchgang 3',
        kind: 'Der Prozess endete nicht binnen N s.',
        message: 'Der Prozess endete nicht binnen 20 s.',
        during: ''
      }
    ])
  })

  it('übergeht Berichte, alte Urteile ohne das Feld und Unlesbares', () => {
    expect(
      interventionsFromReports([
        { path: 'flakes-linux/fake-1.json', data: verdict('x') },
        { path: 'electron-e2e-diagnostics-linux-1/fake-1-verdict.json', data: { failed: [] } },
        { path: 'electron-e2e-diagnostics-linux-2/fake-2-verdict.json', data: undefined }
      ])
    ).toEqual([])
  })

  it('macht aus dem Urteil eines Durchgangs keinen gescheiterten Fall des Flake-Laufs', () => {
    const data = { ...verdict(), failed: [{ file: 'a.e2e.mjs', title: 'A' }] }
    expect(findingsFromReports([{ path: 'flakes-linux/fake-1-eingriffe.json', data }], 'Flake-Lauf').findings).toEqual(
      []
    )
  })
})

describe('findingsFromInterventions', () => {
  const inRun = (system: string, index: number, line: string) => ({
    path: `flakes-${system}/fake-${index}-eingriffe.json`,
    data: verdict(line)
  })

  it('meldet einen einzelnen Eingriff je System nicht als Fall, nennt ihn aber im Bericht', () => {
    const found = interventionsFromReports([inRun('windows', 1, retry('a › A')), inRun('macos', 1, retry('b › B'))])
    expect(findingsFromInterventions(found, 'Flake-Lauf')).toEqual([])
    expect(interventionMarkdown(found)).toContain(`- Windows, Stufe fake, Durchgang 1: ${kind}: `)
    expect(interventionMarkdown(found)).toContain('(bei: b › B)')
    expect(interventionMarkdown([])).toBe('')
  })

  it('macht aus demselben Eingriff bei verschiedenen Fällen ein Issue, das keinen roten Fall behauptet', () => {
    const found = interventionsFromReports([
      inRun('windows', 1, retry('a › A')),
      inRun('windows', 4, retry('b › B', 60000))
    ])
    const findings = findingsFromInterventions(found, 'Flake-Lauf')
    expect(findings).toHaveLength(1)
    expect(issueTitle(findings[0]!)).toBe(`Nachtlauf, Eingriff des Gerüsts: ${kind}`)
    const body = issueBody(findings, run)
    expect(body).toContain(
      `Im Nachtlauf (Flake-Lauf, Windows) griff das Gerüst mehrfach ein: ${kind}: bei a › A; b › B`
    )
    expect(body).toContain('Windows, 2 Eingriffe des Gerüsts, [Lauf 1, Versuch 1]')
    const [next] = planIssues(findings, [{ number: 5, body, comments: [] }], { ...run, id: '2' })
    expect(next).toMatchObject({ action: 'comment', number: 5 })
  })
})
