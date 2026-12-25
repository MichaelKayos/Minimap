/** Die Risiken eines offenen Releases (releases/08, Festlegung 14). */
import { describe, expect, it } from 'vitest'
import type { Release } from '@src/shared/releases/model'
import { blockedTickets, overdueDays, sharedTickets, type RiskBoard } from '@src/shared/releases/risks'
import type { Ticket } from '@src/shared/workflow/model'
import { feature } from '../../builders'
import { numbered, release } from '../../release-builders'

const TODAY = '2026-12-24'

const boardOf = (tickets: Ticket[], doneInMain: string[] = []): RiskBoard => ({
  features: [feature({ id: 'farm' }), feature({ id: 'updates' }), feature({ id: 'alt', sunset: true })],
  tickets,
  epics: [],
  doneInMain
})
const farm = (fields: Partial<Release> = {}): Release =>
  release({ scope: [{ kind: 'feature', id: 'farm' }], ...fields })
const ids = (tickets: readonly Ticket[]): string[] => tickets.map((one) => `${one.feature}/${one.number}`)

describe('Zieldatum überschritten', () => {
  it.each([
    ['heute', '2026-12-24', 0],
    ['gestern', '2026-12-23', 1],
    ['morgen', '2026-12-25', 0],
    ['leer', undefined, 0],
    ['über die Zeitumstellung', '2026-10-24', 61]
  ])('%s', (_name, plannedReleaseDate, days) => {
    expect(overdueDays(release({ plannedReleaseDate }), TODAY)).toBe(days)
  })

  it.each(['released', 'cancelled'] as const)('kein Risiko, wenn das Release %s ist', (status) => {
    expect(overdueDays(release({ status, plannedReleaseDate: '2026-12-01' }), TODAY)).toBe(0)
  })
})

describe('Blockierte Tickets', () => {
  it('nennt ein Ticket mit offenem Blocker im selben und in einem anderen Bereich außerhalb des Umfangs', () => {
    const board = boardOf([
      numbered('farm/01', { blockedBy: ['02'] }),
      numbered('farm/02', { blockedBy: ['updates/01'] }),
      numbered('updates/01')
    ])
    const blocked = blockedTickets(farm(), board)
    expect(ids(blocked.map(({ ticket }) => ticket))).toEqual(['farm/01', 'farm/02'])
    expect(blocked.map(({ blockers }) => blockers.map(({ feature, number }) => `${feature}/${number}`))).toEqual([
      ['farm/02'],
      ['updates/01']
    ])
  })

  it('lässt erledigte Blocker, erledigte Tickets, verworfene und eingestellte Features weg', () => {
    const board = boardOf([
      numbered('farm/01', { blockedBy: ['updates/01'] }),
      numbered('farm/02', { blockedBy: ['updates/02'], status: 'resolved' }),
      numbered('farm/03', { blockedBy: ['updates/02'], status: 'wontfix' }),
      numbered('alt/01', { blockedBy: ['updates/02'] }),
      numbered('updates/01', { status: 'resolved' }),
      numbered('updates/02')
    ])
    const scope = [
      { kind: 'feature', id: 'farm' },
      { kind: 'feature', id: 'alt' }
    ] as const
    expect(blockedTickets(farm({ scope }), board)).toEqual([])
  })

  it('zählt ein Ticket aus zwei Einträgen einmal, und in einem abgesagten Release keines', () => {
    const board = boardOf([numbered('farm/01', { blockedBy: ['updates/01'] }), numbered('updates/01')])
    const scope = [
      { kind: 'feature', id: 'farm' },
      { kind: 'ticket', id: 'farm/01' }
    ] as const
    expect(blockedTickets(farm({ scope }), board)).toHaveLength(1)
    expect(blockedTickets(farm({ scope, status: 'cancelled' }), board)).toEqual([])
  })
})

describe('Tickets in mehreren offenen Releases', () => {
  const board = boardOf([numbered('farm/01'), numbered('farm/02'), numbered('farm/03')])
  const ticket = (id: string, fields: Partial<Release>): Release =>
    release({ scope: [{ kind: 'ticket', id }], ...fields })

  it('trennt nach der Zahl der Releases', () => {
    const one = farm()
    const all = [one, ticket('farm/01', { version: '0.2.0' }), ticket('farm/02', { version: '0.2.1' })]
    const groups = sharedTickets(one, [...all, ticket('farm/02', { version: '0.3.0' })], board)
    expect(groups.map(({ releases, tickets }) => [releases, ids(tickets)])).toEqual([
      [2, ['farm/01']],
      [3, ['farm/02']]
    ])
  })

  it('zählt veröffentlichte und abgesagte Releases nicht mit', () => {
    const one = farm()
    const closed = (['released', 'cancelled'] as const).map((status) => farm({ version: '0.0.9', status }))
    expect(sharedTickets(one, [one, ...closed], board)).toEqual([])
  })
})
