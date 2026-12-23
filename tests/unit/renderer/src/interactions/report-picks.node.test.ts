// Ticket 31: Auswahl und Anmerkung hängen am Befund, nicht am Filter. Ein Filterwechsel verliert nichts; ausgeblendete
// gewählte Befunde zählen mit und stehen in der Vorschau; eine Anmerkung geht nur freigegeben ins Ticket.
import { describe, expect, it } from 'vitest'
import type { ReportFrame } from '@src/shared/interactions/quick/report'
import { findingRows, matchesFilter, REPORT_FILTERS } from '@src/renderer/src/interactions/report-view'
import {
  hiddenPicks,
  pickedIds,
  pickOf,
  ticketPicks,
  withPick,
  type Picks
} from '@src/renderer/src/interactions/report-picks'

const report = {
  title: 'Bericht',
  revision: 'r1',
  findings: [
    { id: 'a', text: 'Belegt', source: 'src/a.ts' },
    { id: 'b', text: 'Offen', unverified: true },
    { id: 'c', text: 'Auch offen', unverified: true }
  ]
} as unknown as ReportFrame

const found = new Map([['src/a.ts', 'src/a.ts' as never]])
const shownWith = (filter: (typeof REPORT_FILTERS)[number]) =>
  findingRows(report, found)
    .filter((row) => matchesFilter(row, filter))
    .map((row) => row.finding.id)

let picks: Picks = new Map()
picks = withPick(picks, 'c', { picked: true, note: 'Bitte zuerst', share: true })
picks = withPick(picks, 'a', { picked: true, note: 'Nur für mich' })
picks = withPick(picks, 'b', { note: 'Merken, nicht wählen', share: true })

describe('report-picks', () => {
  it('Filterwechsel ändert weder Auswahl noch Anmerkung', () => {
    const before = ticketPicks(picks, report)
    for (const filter of REPORT_FILTERS) {
      expect(shownWith(filter).length).toBeGreaterThan(0)
      expect(ticketPicks(picks, report)).toEqual(before)
    }
    expect(pickOf(picks, 'b')).toEqual({ picked: false, note: 'Merken, nicht wählen', share: true })
  })

  it('zählt gewählte, derzeit ausgeblendete Befunde', () => {
    expect(hiddenPicks(picks, report, shownWith('all'))).toBe(0)
    expect(hiddenPicks(picks, report, shownWith('evidenced'))).toBe(1)
    expect(hiddenPicks(picks, report, shownWith('open'))).toBe(1)
  })

  it('die Vorschau bekommt alle gewählten in Berichtsfolge, auch ausgeblendete; Anmerkung nur freigegeben', () => {
    expect(pickedIds(picks, report)).toEqual(['a', 'c'])
    expect(ticketPicks(picks, report)).toEqual([{ id: 'a' }, { id: 'c', note: 'Bitte zuerst' }])
  })

  it('eine abgewählte Zeile behält ihre Anmerkung für später', () => {
    const off = withPick(picks, 'c', { picked: false })
    expect(ticketPicks(off, report)).toEqual([{ id: 'a' }])
    expect(pickOf(withPick(off, 'c', { picked: true }), 'c').note).toBe('Bitte zuerst')
  })
})
