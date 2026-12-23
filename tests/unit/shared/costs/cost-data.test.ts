import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { costs } from '@src/shared/contract/costs'
import { costDataOf, costUsageOf, linksOf, type CostDataInput } from '@src/shared/costs/cost-data'
import { sumSessions, usageById } from '@src/shared/costs/cost-sum'
import { builtInPrices, readPriceFile } from '@src/shared/costs/price-file'
import { PRICES_AS_OF } from '@src/shared/costs/prices'
import type { Session } from '@src/shared/session'
import { costMetrics, dayBuckets, sessionUsage } from '@tests/fakes/cost-data'
import { sid } from '@tests/fakes/session-id'
import { feature, ticket } from '@tests/unit/builders'

const T1 = '.scratch/alpha/issues/01-a.md'
const T2 = '.scratch/alpha/issues/02-b.md'

function listed(id: string, fields: Partial<Session> = {}): Session {
  return { id: sid(id), cwd: '/repo', lastActivity: 0, archived: false, ...fields }
}

function input(fields: Partial<CostDataInput> = {}): CostDataInput {
  return {
    usage: [
      sessionUsage('a', {
        own: dayBuckets('claude-x', ['2026-12-18', 100, 10]),
        subagents: {
          s1: dayBuckets('claude-y', ['2026-12-18', 50, 5]),
          s2: dayBuckets('claude-y', ['2026-12-18', 30, 3])
        },
        metrics: costMetrics({ changedFiles: ['src/a.ts'], subagents: 2 })
      }),
      sessionUsage('b', { own: dayBuckets('claude-x', ['2026-12-01', 7, 1]) }),
      sessionUsage('c')
    ],
    book: { state: 'stored' },
    timeZone: 'Europe/Berlin',
    board: {
      root: '.scratch',
      features: [feature({ id: 'alpha', path: '.scratch/alpha', title: 'Alpha', epic: 'e1' })],
      tickets: [
        ticket({ path: T1, feature: 'alpha', title: 'Erstes', number: '01', status: 'resolved', sessions: ['a'] }),
        ticket({ path: T2, feature: 'alpha', title: 'Zweites', number: '02' })
      ]
    },
    epics: [{ id: 'e1', title: 'Epos', description: '', features: [] }],
    epicLinks: {},
    sessions: [
      listed('a', { title: 'Anmelden', status: 'running', origin: 'cli', location: 'terminal' }),
      listed('b', { status: 'ended', archived: true, startedFrom: sid('a') }),
      listed('c', { status: 'free' })
    ],
    prices: builtInPrices(),
    // 23:30 UTC ist in Berlin schon der nächste Tag.
    now: new Date(Date.UTC(2026, 11, 18, 23, 30)),
    ...fields
  }
}

describe('Stoff der Ansicht „Kosten“ (kosten/06)', () => {
  it('gibt Zeitzone, heute in dieser Zone, Basisordner und den Stand des Kostenbuchs mit', () => {
    const data = costDataOf(input({ book: { state: 'stored', rebuiltAt: '2026-12-17T10:00:00Z' } }))
    expect(data).toMatchObject({ root: '.scratch', timeZone: 'Europe/Berlin', today: '2026-12-19' })
    expect(data.book).toEqual({ state: 'stored', rebuiltAt: '2026-12-17T10:00:00Z' })
  })

  it('ordnet zu wie kosten/04: Ticket, Feature, Epic, geerbt über „Gestartet aus“, sonst „Ohne Ticket“', () => {
    const { assignment } = costDataOf(input())
    expect(assignment.tickets[T1]?.sessions).toEqual([sid('a'), sid('b')])
    expect(assignment.features['alpha']?.sessions).toEqual([sid('a'), sid('b')])
    expect(assignment.epics['e1']?.sessions).toEqual([sid('a'), sid('b')])
    expect(assignment.sessions['b']).toMatchObject({ startedFrom: sid('a'), inheritedFrom: sid('a') })
    expect(assignment.withoutTicket).toEqual([sid('c')])
  })

  it('lässt Tickets ohne Sessions weg, auch in der Liste ihres Features', () => {
    const { assignment, names } = costDataOf(input())
    expect(Object.keys(assignment.tickets)).toEqual([T1])
    expect(assignment.features['alpha']?.tickets).toEqual([T1])
    expect(Object.keys(names.tickets)).toEqual([T1])
  })

  it('nennt Titel von Features, Tickets und Epics und je Session Titel, Status, Herkunft und Ort', () => {
    const { names } = costDataOf(input())
    expect(names.features).toEqual({ alpha: { title: 'Alpha' } })
    expect(names.tickets[T1]).toEqual({ title: 'Erstes', number: '01', status: 'resolved' })
    expect(names.epics).toEqual({ e1: { title: 'Epos' } })
    expect(names.sessions['a']).toEqual({ title: 'Anmelden', status: 'running', origin: 'cli', location: 'terminal' })
    expect(names.sessions['b']).toEqual({ status: 'ended', archived: true })
  })

  it('nennt als laufend nur Sessions, die gerade arbeiten oder warten', () => {
    const data = costDataOf(
      input({ sessions: [listed('a', { status: 'needs-you' }), listed('b', { status: 'running' }), listed('c')] })
    )
    expect(data.running).toEqual([sid('a'), sid('b')])
  })

  it('schickt nur die eigenen Preise mit dem Stand der eingebauten und dem Hinweis auf ungültige', () => {
    expect(costDataOf(input()).prices).toEqual({ own: [], invalid: false, builtInAsOf: PRICES_AS_OF })
    const own = readPriceFile({
      models: { 'claude-x': { input: 1, output: 2, cacheWrite5m: 1, cacheWrite1h: 1, cacheRead: 0.1 } }
    })
    const { prices } = costDataOf(input({ prices: { ...own, invalid: true } }))
    expect(prices.own.map((entry) => entry.model)).toEqual(['claude-x'])
    expect(prices.invalid).toBe(true)
  })

  it('fasst die Subagenten einer Session zu einer Liste zusammen; die Summe ist dieselbe wie aus dem Kostenbuch', () => {
    const data = costDataOf(input())
    const session = data.sessions.find((one) => one.sessionId === sid('a'))!
    expect(session.own).toHaveLength(1)
    expect(session.subagents).toEqual([
      expect.objectContaining({ model: 'claude-y', tokens: expect.objectContaining({ input: 80 }) })
    ])
    const fromData = sumSessions(data.assignment.folder, costUsageOf(data))
    const fromBook = sumSessions(data.assignment.folder, usageById(input().usage))
    expect(fromData).toEqual(fromBook)
  })

  it('besteht das Schema des Vertrags und gibt dem Kostenbuch die Zuordnung je Session', () => {
    const data = { ...costDataOf(input()), revision: 3 }
    expect(v.safeParse(costs.changed.value, data).success).toBe(true)
    expect(linksOf(data.assignment)['a']).toEqual({ tickets: [T1], features: ['alpha'], epics: ['e1'] })
    expect(linksOf(data.assignment)['c']).toEqual({ tickets: [], features: [], epics: [] })
  })
})
