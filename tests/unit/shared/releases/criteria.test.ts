/** Die Freigabekriterien eines Releases (releases/10, Festlegung 10): Stand, Summe, Schritte und neuer Stand der Datei. */
import { describe, expect, it } from 'vitest'
import {
  criterionStands,
  metCount,
  rebasedCriteria,
  withCriterion,
  withDone,
  withoutCriterion
} from '@src/shared/releases/criteria'
import type { ReleaseCriterion } from '@src/shared/releases/model'
import { detailChange, settledEdit, withEdit } from '@src/shared/releases/details'
import { numbered, readFile, release, releaseFile } from '../../release-builders'

const docs = { title: 'Doku', done: false }
const legal = { title: 'Recht', done: true }
const build = { title: 'Paket', ticket: 'farm/01' }

describe('Stand je Kriterium', () => {
  const running = numbered('farm/02')
  const tickets = [
    numbered('farm/01', { status: 'resolved' }),
    running,
    numbered('farm/03', { status: 'archived', archivedFrom: 'resolved' }),
    numbered('farm/04', { status: 'wontfix' })
  ]
  const standOf = (criterion: ReleaseCriterion) => criterionStands([criterion], tickets)[0]

  it.each([
    ['erledigtes Ticket: erfüllt', build, { state: 'met' }],
    ['erledigt und archiviert: erfüllt', { title: 'A', ticket: 'farm/03' }, { state: 'met' }],
    ['offenes Ticket: sein Stand', { title: 'A', ticket: 'farm/02' }, { state: 'ticket', ticket: running }],
    ['verworfenes Ticket: nicht erfüllt', { title: 'A', ticket: 'farm/04' }, { state: 'ticket', ticket: tickets[3] }],
    ['Ticket, das es nicht gibt', { title: 'A', ticket: 'farm/99' }, { state: 'missing' }],
    ['abgehakt', legal, { state: 'met' }],
    ['nicht abgehakt', docs, { state: 'open' }]
  ] as [string, ReleaseCriterion, object][])('%s', (_name, criterion, stand) => {
    expect(standOf(criterion)).toEqual(stand)
  })

  it('ein Eintrag der Datei ohne `ticket` und ohne `done` ist offen', () => {
    const file = readFile('0.1.0.md', 'schema_version: 1\nversion: "0.1.0"\ncriteria:\n  - title: "Doku"')
    const criteria = file.read.state === 'valid' ? file.read.release.criteria : []
    expect(criterionStands(criteria, tickets)).toEqual([{ state: 'open' }])
  })

  it('zählt nur erfüllte; zwei Kriterien dürfen dasselbe Ticket nennen', () => {
    const criteria = [build, { ...build, title: 'Noch eins' }, legal, docs, { title: 'A', ticket: 'farm/99' }]
    expect(metCount(criterionStands(criteria, tickets))).toBe(3)
  })
})

describe('Schritte', () => {
  it('hakt genau das eine Kriterium ab und öffnet es wieder; eines mit Ticket bleibt', () => {
    const list = [docs, docs, build]
    expect(withDone(list, 1, true)).toEqual([docs, { ...docs, done: true }, build])
    expect(withDone(withDone(list, 1, true), 1, false)).toEqual(list)
    expect(withDone(list, 2, true)).toEqual(list)
  })

  it('fügt am Ende an, dasselbe nicht zweimal, und entfernt nach der Stelle', () => {
    expect(withCriterion([docs], build)).toEqual([docs, build])
    expect(withCriterion([legal], { ...legal, done: false })).toEqual([legal])
    expect(withoutCriterion([docs, build, docs], 0)).toEqual([build, docs])
  })
})

describe('Neuer Stand der Datei (D8)', () => {
  it('behält, was von außen kam, und wiederholt nur die eigenen Schritte', () => {
    const other = { title: 'Von außen', done: false }
    const edit = { from: [docs, legal], to: [{ ...docs, done: true }, build] }
    expect(rebasedCriteria(edit, [other, docs, legal])).toEqual([other, { ...docs, done: true }, build])
    expect(rebasedCriteria(edit, [legal])).toEqual([build])
    expect(rebasedCriteria(edit, edit.to)).toEqual(edit.to)
  })

  it('unterscheidet gleiche Kriterien nach ihrer Stelle', () => {
    const edit = { from: [docs, docs], to: [docs, { ...docs, done: true }] }
    expect(rebasedCriteria(edit, [docs, docs, legal])).toEqual([...edit.to, legal])
  })
})

describe('Eingabe auf der Seite', () => {
  const one = release({ criteria: [docs, build] })
  const ticked = { from: one.criteria, to: withDone(one.criteria, 0, true) }

  it('fällt weg, wenn die Liste wieder wie gelesen dasteht oder der Stand sie schon enthält', () => {
    expect(withEdit({ criteria: ticked }, { criteria: { from: one.criteria, to: [docs, build] } }, one)).toEqual({})
    expect(settledEdit({ criteria: ticked }, { ...one, criteria: ticked.to })).toEqual({})
  })

  it.each(['cancelled', 'released'] as const)('gilt nicht mehr, sobald das Release %s ist', (status) => {
    expect(settledEdit({ criteria: ticked }, { ...one, status })).toEqual({})
  })

  it('ändert mit dem Abhaken nur `criteria`, zusammen mit dem Namen beide Felder', () => {
    const file = releaseFile({ criteria: one.criteria })
    expect(detailChange(file, { criteria: ticked })?.fields).toEqual({ criteria: ticked.to })
    expect(detailChange(file, { criteria: ticked, name: 'Hof' })?.fields).toEqual({ name: 'Hof', criteria: ticked.to })
  })
})
