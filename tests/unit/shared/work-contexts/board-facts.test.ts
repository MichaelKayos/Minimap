import { describe, expect, it } from 'vitest'
import { boardFacts } from '@src/shared/work-contexts/board-facts'
import { feature, snapshot, ticket } from '../../builders'

const ID = 'c1'
const T1 = '.scratch/alpha/issues/01-ticket.md'
const T2 = '.scratch/alpha/issues/02-zweites.md'
const ticketLink = { kind: 'ticket' as const, ref: T1 }

describe('Fakten aus dem Board (Ticket 62)', () => {
  it('nennt den Status eines verknüpften Tickets; ein neuer Status ist ein neuer Fakt', () => {
    const open = boardFacts(ID, [ticketLink], snapshot({ tickets: [ticket(), ticket({ path: T2, number: '02' })] }), 5)
    expect(open).toEqual([
      expect.objectContaining({ kind: 'ticket', source: 'board', subject: 'alpha #01 Ticket · ready-for-agent', at: 5 })
    ])
    expect(open[0]).not.toHaveProperty('outcome')
    const later = boardFacts(ID, [ticketLink], snapshot({ tickets: [ticket({ status: 'in-progress' })] }), 6)
    expect(later[0]?.key).not.toBe(open[0]?.key)
  })

  it('meldet offene Abhängigkeiten eines verknüpften Tickets als Blocker, erledigte nicht', () => {
    const blocked = ticket({ blockedBy: ['02', '03'] })
    const board = snapshot({
      tickets: [
        blocked,
        ticket({ path: T2, number: '02', title: 'Zweites' }),
        ticket({ number: '03', path: 'x', status: 'resolved' })
      ]
    })
    const blockers = boardFacts(ID, [ticketLink], board, 1).filter((fact) => fact.kind === 'blocker')
    expect(blockers.map((fact) => fact.subject)).toEqual(['alpha #01 Ticket ← #02 Zweites'])
  })

  it('erkennt den Abschluss des Features eines verknüpften Tickets', () => {
    const done = snapshot({
      tickets: [ticket({ status: 'resolved' }), ticket({ path: T2, number: '02', status: 'wontfix' })]
    })
    const facts = boardFacts(ID, [ticketLink], done, 1)
    expect(facts.map((fact) => [fact.kind, fact.outcome])).toEqual([
      ['ticket', 'completed'],
      ['feature-done', 'completed']
    ])
    expect(facts[1]?.subject).toBe('Alpha')
  })

  it('kein Abschluss, solange ein Ticket offen ist, ohne erledigtes oder bei eingestelltem Feature', () => {
    const link = [{ kind: 'feature' as const, ref: '.scratch/alpha/' }]
    const open = snapshot({ tickets: [ticket({ status: 'resolved' }), ticket({ path: T2, number: '02' })] })
    const none = snapshot({ tickets: [ticket({ status: 'wontfix' })] })
    const sunset = snapshot({ features: [feature({ sunset: true })], tickets: [ticket({ status: 'resolved' })] })
    expect(boardFacts(ID, link, open, 1)).toEqual([])
    expect(boardFacts(ID, link, none, 1)).toEqual([])
    expect(boardFacts(ID, link, sunset, 1)).toEqual([])
    const closed = snapshot({ tickets: [ticket({ status: 'resolved' })] })
    expect(boardFacts(ID, link, closed, 1).map((fact) => fact.kind)).toEqual(['feature-done'])
  })

  it('zählt die Fassung aus einem Worktree erst als erledigt, wenn sie im Hauptordner erledigt ist', () => {
    const inWorktree = ticket({ status: 'resolved', worktree: '/wt' })
    const link = [{ kind: 'feature' as const, ref: '.scratch/alpha' }]
    expect(boardFacts(ID, link, snapshot({ tickets: [inWorktree] }), 1)).toEqual([])
    expect(boardFacts(ID, link, snapshot({ tickets: [inWorktree], doneInMain: [T1] }), 1)).toHaveLength(1)
  })

  it('übergeht Branch- und Dateibezüge und fehlende Tickets', () => {
    const links = [
      { kind: 'branch' as const, ref: 'main' },
      { kind: 'file' as const, ref: 'a.md' },
      { kind: 'ticket' as const, ref: '.scratch/alpha/issues/99-fehlt.md' }
    ]
    expect(boardFacts(ID, links, snapshot({ tickets: [ticket({ status: 'resolved' })] }), 1)).toEqual([])
  })
})
