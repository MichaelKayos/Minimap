import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { costsBackLink } from '@src/renderer/src/costs/back-link'
import { costContext } from '@src/renderer/src/costs/cost-totals'
import { parentScope, scopeExists, scopeTitle } from '@src/renderer/src/costs/scope'
import {
  epicPage,
  featurePage,
  sortTicketLines,
  ticketPage,
  withoutTicketPage
} from '@src/renderer/src/costs/scope-pages'
import { sessionNotes, sortSessionLines, startedOutside } from '@src/renderer/src/costs/session-lines'
import { scopeData } from '@tests/fakes/cost-scopes'
import { sid, sids } from '@tests/fakes/session-id'

afterEach(() => setLanguage('de'))

const near = (value: number) => Number(value.toFixed(6))
const context = (range: 7 | 30 | 'all' = 30) => costContext(scopeData(), range)

describe('Feature, Ticket, Epic und „Ohne Ticket“ (kosten/07)', () => {
  it('zeigt das Feature je Ticket; die Summe zählt jede Session einmal', () => {
    const page = featurePage(context(), 'kosten')!
    expect(page.title).toBe('Kosten und Analytics')
    expect(page.path).toBe('.scratch/kosten/')
    expect(page.tickets.map(({ number }) => number)).toEqual(['06', '07'])
    // a 9,69 + b 1,40 + e 0,70 + g 0,70 (am Feature selbst)
    expect(near(page.total.money.usd)).toBe(12.49)
    const rows = page.tickets.reduce((sum, ticket) => sum + ticket.total.money.usd, 0)
    expect(rows).toBeGreaterThan(page.total.money.usd)
    expect(page.tickets.map((ticket) => [ticket.sessions, ticket.sharedSessions])).toEqual([
      [3, 2],
      [2, 2]
    ])
    expect(page.shared).toBe(true)
    expect(page.direct.map(({ id }) => id)).toEqual(sids('g'))
    expect(page.total.sum.metrics.changedFiles).toEqual(['src/a.ts', 'src/b.ts'])
  })

  it('sortiert Tickets nach Spalte, ein unbekannter Betrag zuletzt', () => {
    const { tickets } = featurePage(context(), 'kosten')!
    const byTitle = sortTicketLines(tickets, { key: 'title', direction: 'descending' })
    expect(byTitle.map(({ number }) => number)).toEqual(['07', '06'])
    const bySessions = sortTicketLines(tickets, { key: 'sessions', direction: 'ascending' })
    expect(bySessions.map(({ number }) => number)).toEqual(['07', '06'])
  })

  it('zeigt das Ticket mit Typ, Feature und seinen Sessions mit Hinweisen', () => {
    const page = ticketPage(context(), 'kosten/07.md')!
    expect(page).toMatchObject({ title: 'Seiten', number: '07', type: 'bug' })
    expect(page.feature).toEqual({ id: 'kosten', title: 'Kosten und Analytics' })
    expect(page.lines.map(({ id }) => id)).toEqual(sids('a', 'e'))
    const [a, e] = page.lines
    expect(a?.notes.map(({ text }) => text)).toEqual(['geteilt mit 2 Tickets', '2 Subagenten', 'Betrag gemeldet'])
    expect(e?.notes.map(({ text }) => text)).toEqual(['geteilt mit 2 Tickets', 'gestartet aus „Kosten bauen“'])
    expect(near(a!.share + e!.share)).toBe(1)
    expect(a?.status).toBe('running')
    expect(a?.runtime).toEqual({ ms: 3_600_000, source: 'reported' })
  })

  it('sortiert Sessions nach Beginn und Laufzeit, Fehlendes zuletzt', () => {
    const { lines } = ticketPage(context(), 'kosten/06.md')!
    expect(sortSessionLines(lines, { key: 'start', direction: 'ascending' }).map(({ id }) => id)).toEqual(
      sids('b', 'a', 'e')
    )
    expect(sortSessionLines(lines, { key: 'runtime', direction: 'descending' }).map(({ id }) => id)).toEqual(
      sids('a', 'b', 'e')
    )
  })

  it('kennt Transkript gelöscht, enthält Ursprung und außerhalb der App gestartet', () => {
    const data = scopeData()
    data.sessions = data.sessions.map((one) =>
      one.sessionId === 'g'
        ? {
            ...one,
            reported: {
              kind: 'includes-origin',
              origin: sid('a'),
              cost: { totalCostUSD: 1, byModel: {}, hasUnknownModelCost: false }
            }
          }
        : one
    )
    const notes = sessionNotes(costContext(data, 30), sid('g')).map(({ key }) => key)
    expect(notes).toEqual(['transcriptGone', 'reported', 'includesOrigin'])
    expect(startedOutside({ origin: 'vscode' })).toBe(true)
    expect(startedOutside({ origin: 'app' })).toBe(true)
    expect(startedOutside({ location: 'terminal' })).toBe(true)
    expect(startedOutside({ origin: 'cli', location: 'app' })).toBe(false)
    expect(startedOutside(undefined)).toBe(false)
  })

  it('zeigt „Ohne Ticket“ mit den außerhalb gestarteten Sessions gekennzeichnet', () => {
    const page = withoutTicketPage(context(), 'Ohne Ticket')
    expect(page.lines.map(({ id, outside }) => [id, outside])).toEqual([[sid('x'), true]])
    expect(page.lines[0]?.notes.map(({ key }) => key)).toEqual(['outside'])
  })

  it('zeigt das Epic mit seinen Features und den direkt verknüpften Sessions', () => {
    const page = epicPage(context(), 'analytics')!
    expect(page.title).toBe('Analytics')
    expect(page.features.map(({ id }) => id)).toEqual(['kosten'])
    expect(page.direct.map(({ id }) => id)).toEqual(sids('f'))
    expect(near(page.total.money.usd)).toBe(13.19)
    expect(page.total.sum.sessions).toBe(5)
  })

  it('lässt im Zeitraum fallen, was dort keine Tokens hat', () => {
    const page = ticketPage(context(7), 'kosten/06.md')!
    expect(page.lines.map(({ id }) => id)).toEqual(sids('a', 'e'))
    expect(page.sessions).toEqual(sids('a', 'b', 'e'))
  })
})

describe('Umfang, Name und eine Ebene hinauf (kosten/07)', () => {
  const data = scopeData()

  it('kennt, was es gibt, und nennt es', () => {
    expect(scopeExists(data, { kind: 'ticket', id: 'kosten/07.md' })).toBe(true)
    expect(scopeExists(data, { kind: 'ticket', id: 'weg.md' })).toBe(false)
    expect(scopeExists(data, { kind: 'session', id: 'a' })).toBe(true)
    expect(scopeExists(data, { kind: 'session', id: 'weg' })).toBe(false)
    expect(scopeTitle(data, { kind: 'ticket', id: 'kosten/07.md' })).toBe('#07 Seiten')
    expect(scopeTitle(data, { kind: 'session', id: 'weg' })).toBe('Session nicht gefunden')
    expect(scopeTitle(data, { kind: 'without-ticket' })).toBe('Ohne Ticket')
    expect(scopeTitle(data, undefined)).toBe('Kosten')
  })

  it('geht Session → startende Session oder Ticket → Feature → Epic → Kosten', () => {
    expect(parentScope(data, { kind: 'session', id: 'e' })).toEqual({ kind: 'session', id: 'a' })
    expect(parentScope(data, { kind: 'session', id: 'a' })).toEqual({ kind: 'ticket', id: 'kosten/06.md' })
    expect(parentScope(data, { kind: 'session', id: 'g' })).toEqual({ kind: 'feature', id: 'kosten' })
    expect(parentScope(data, { kind: 'session', id: 'f' })).toEqual({ kind: 'epic', id: 'analytics' })
    expect(parentScope(data, { kind: 'session', id: 'x' })).toEqual({ kind: 'without-ticket' })
    expect(parentScope(data, { kind: 'ticket', id: 'kosten/06.md' })).toEqual({ kind: 'feature', id: 'kosten' })
    expect(parentScope(data, { kind: 'feature', id: 'kosten' })).toEqual({ kind: 'epic', id: 'analytics' })
    expect(parentScope(data, { kind: 'feature', id: 'board' })).toBeUndefined()
    expect(parentScope(data, { kind: 'epic', id: 'analytics' })).toBeUndefined()
    expect(parentScope(data, { kind: 'without-ticket' })).toBeUndefined()
  })

  it('führt zurück, woher man kam, sonst eine Ebene hinauf', () => {
    const scope = { kind: 'ticket', id: 'kosten/07.md' } as const
    expect(costsBackLink({ kind: 'costs', scope: { kind: 'feature', id: 'kosten' } }, { data, scope })).toEqual({
      label: 'Kosten und Analytics',
      history: true
    })
    expect(costsBackLink({ kind: 'costs' }, { data, scope })).toEqual({ label: 'Kosten', history: true })
    expect(costsBackLink(undefined, { data, scope })).toEqual({
      label: 'Kosten und Analytics',
      history: false,
      up: { scope: { kind: 'feature', id: 'kosten' } }
    })
    expect(costsBackLink(undefined, { data, scope: { kind: 'epic', id: 'analytics' } })).toEqual({
      label: 'Kosten',
      history: false,
      up: {}
    })
  })

  it('spricht Englisch', () => {
    setLanguage('en')
    expect(scopeTitle(data, { kind: 'without-ticket' })).toBe('Without ticket')
    expect(scopeTitle(data, { kind: 'feature', id: 'weg' })).toBe('Feature not found')
  })
})
