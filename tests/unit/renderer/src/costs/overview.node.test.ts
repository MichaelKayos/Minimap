import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { costContext, rangeDays, totalOf } from '@src/renderer/src/costs/cost-totals'
import { costsOverview, historyDays } from '@src/renderer/src/costs/overview'
import { costDataWith, costSession, dayBuckets } from '@tests/fakes/cost-data'
import { folderData, OPUS } from '@tests/fakes/cost-folder'
import { sids } from '@tests/fakes/session-id'

afterEach(() => setLanguage('de'))

const near = (value: number) => Number(value.toFixed(6))

describe('Summe des Ordners im Zeitraum (kosten/06)', () => {
  it('zählt nur Sessions mit Tokens im Zeitraum, jede einmal', () => {
    const { total } = costsOverview(costContext(folderData(), 30))
    expect(total.ids).toEqual(sids('a', 'b', 'c'))
    expect(total.sum.sessions).toBe(3)
    // a: 5 + 2,50 + 2 (Cache) = 9,50 $; b: 1 + 0,40 = 1,40 $; c hat keinen Preis.
    expect(near(total.money.usd)).toBe(10.9)
    expect(total.money.tokensWithoutPrice).toBe(500_000)
    expect(total.amount).toEqual({ kind: 'partial', usd: total.money.usd })
  })

  it('nimmt in 7 Tagen nur die Tage dieser Woche, in „Alles“ jede Session', () => {
    expect(costsOverview(costContext(folderData(), 7)).total.ids).toEqual(sids('a', 'c'))
    expect(costsOverview(costContext(folderData(), 'all')).total.ids).toEqual(sids('a', 'b', 'c', 'd'))
  })

  it('zeigt einen Betrag nie als 0, wenn kein Token einen Preis hat', () => {
    const data = costDataWith([costSession('x', { own: dayBuckets('claude-neu-1', ['2026-12-18', 10, 0]) })])
    expect(totalOf(costContext(data, 7), sids('x')).amount).toEqual({ kind: 'unknown' })
  })

  it('kennt den leeren Zeitraum und den letzten aktiven Tag', () => {
    const data = costDataWith([costSession('d', { own: dayBuckets(OPUS, ['2026-10-01', 100, 0]) })])
    const overview = costsOverview(costContext(data, 7))
    expect(overview.empty).toBe(true)
    expect(overview.lastActiveDay).toBe('2026-10-01')
    expect(costsOverview(costContext(data, 'all')).empty).toBe(false)
  })
})

describe('Features, Epics und „Ohne Ticket“ (kosten/06)', () => {
  it('zeigt die Features nach Betrag mit Anteil am Ordner und Tickets mit Sessions', () => {
    const { features } = costsOverview(costContext(folderData(), 30))
    expect(features.map(({ id, title, path, tickets }) => ({ id, title, path, tickets }))).toEqual([
      { id: 'kosten', title: 'Kosten und Analytics', path: '.scratch/kosten/', tickets: 2 },
      { id: 'board', title: 'Workflow-Board', path: '.scratch/board/', tickets: 1 }
    ])
    // a zählt im Feature einmal, obwohl es an zwei Tickets hängt.
    expect(features[0]?.total.ids).toEqual(sids('a', 'b'))
    expect(features[0]?.share).toBe(1)
    expect(features[1]?.total.amount).toEqual({ kind: 'unknown' })
    expect(features[1]?.share).toBe(0)
  })

  it('lässt Features ohne Session im Zeitraum weg und zählt Tickets im Zeitraum', () => {
    const { features } = costsOverview(costContext(folderData(), 7))
    expect(features.map(({ id, tickets }) => [id, tickets])).toEqual([
      ['kosten', 2],
      ['board', 1]
    ])
    expect(features[0]?.total.ids).toEqual(sids('a'))
  })

  it('gruppiert nach Epic mit eigener Summe und „Ohne Epic“ zuletzt', () => {
    const { epics } = costsOverview(costContext(folderData(), 30))
    expect(epics.map(({ id, title, features }) => [id, title, features.map((one) => one.id)])).toEqual([
      ['analytics', 'Analytics', ['kosten']],
      [undefined, 'Ohne Epic', ['board']]
    ])
    expect(epics[0]?.total.ids).toEqual(sids('a', 'b'))
  })

  it('setzt „Ohne Ticket“ ab, nur wenn es dort Sessions im Zeitraum gibt', () => {
    expect(costsOverview(costContext(folderData(), 30)).withoutTicket).toBeUndefined()
    const all = costsOverview(costContext(folderData(), 'all')).withoutTicket
    expect(all?.title).toBe('Ohne Ticket')
    expect(all?.total.ids).toEqual(sids('d'))
  })
})

describe('Teuerste Sessions und Verlauf (kosten/06)', () => {
  it('nennt höchstens fünf Sessions nach Betrag mit dem Ort, an dem sie zählen', () => {
    const data = folderData()
    data.names.sessions['a'] = { title: 'Kosten bauen', status: 'running' }
    const { topSessions } = costsOverview(costContext(data, 'all'))
    expect(topSessions.map(({ id, title, status, place }) => ({ id, title, status, place }))).toEqual([
      { id: 'a', title: 'Kosten bauen', status: 'running', place: '#06, #07 · Kosten und Analytics' },
      { id: 'b', title: 'b', status: undefined, place: '#06 · Kosten und Analytics' },
      { id: 'd', title: 'd', status: undefined, place: 'Ohne Ticket' },
      { id: 'c', title: 'c', status: undefined, place: '#01 · Workflow-Board' }
    ])
  })

  it('lässt Sessions ohne Tokens und ohne gemeldeten Betrag weg, auch in „Alles“', () => {
    const reported = { totalCostUSD: 0.5, byModel: { [OPUS]: 0.5 }, hasUnknownModelCost: false }
    const data = costDataWith([
      costSession('a', { own: dayBuckets(OPUS, ['2026-12-18', 1_000, 0]) }),
      costSession('leer'),
      costSession('gemeldet', { reported: { kind: 'own', cost: reported } })
    ])
    expect(costsOverview(costContext(data, 'all')).topSessions.map(({ id }) => id)).toEqual(sids('a', 'gemeldet'))
  })

  it('füllt jeden Tag des Zeitraums, mit Tokens ohne Preis je Tag', () => {
    const { days } = costsOverview(costContext(folderData(), 30))
    expect(days).toHaveLength(30)
    expect(days.at(-1)).toEqual({ day: '2026-12-19', amount: { kind: 'known', usd: 0 }, tokens: 0 })
    const yesterday = days.at(-2)
    expect(yesterday?.day).toBe('2026-12-18')
    expect(yesterday?.amount.kind).toBe('partial')
    expect(yesterday?.tokensWithoutPrice).toBe(500_000)
  })

  it('zeigt über „Alles“ die Tage vom ersten Tag mit Tokens an', () => {
    expect(historyDays('all', '2026-12-19', '2026-12-17')).toEqual(['2026-12-17', '2026-12-18', '2026-12-19'])
    expect(historyDays('all', '2026-12-19', undefined)).toEqual(['2026-12-19'])
    expect(historyDays('all', '2026-12-19', '2020-01-01')).toHaveLength(366)
  })

  it('prüft Tage nur bei 7 und 30', () => {
    expect(rangeDays('all', '2026-12-19')).toBeUndefined()
    const week = rangeDays(7, '2026-12-19')
    expect([week?.('2026-12-13'), week?.('2026-12-12')]).toEqual([true, false])
  })
})
