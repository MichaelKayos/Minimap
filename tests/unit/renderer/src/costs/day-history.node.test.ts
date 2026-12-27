import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import {
  axisIndices,
  barName,
  barRatios,
  dayKeyMove,
  fillDays,
  hasTokens,
  historyLabel,
  historyReading,
  lastDays,
  type CostDay
} from '@src/renderer/src/costs/day-history'
import { COST_RANGES, emptyTitle, rangeChoice, rangeSpan } from '@src/renderer/src/costs/range'

afterEach(() => setLanguage('de'))

const plain = (text: string) => text.replace(/\u00a0/g, ' ')
const day = (date: string, usd: number | undefined, tokens: number, tokensWithoutPrice = 0): CostDay => ({
  day: date,
  amount: usd === undefined ? { kind: 'unknown' } : { kind: tokensWithoutPrice ? 'partial' : 'known', usd },
  tokens,
  tokensWithoutPrice
})

const days = [day('2026-12-07', 2, 1000), day('2026-12-08', 8, 2_500_000), day('2026-12-09', 0, 0)]

describe('Verlauf je Tag (kosten/06)', () => {
  it('zeichnet Balken im Verhältnis zum höchsten Tag, einen kleinen Tag noch sichtbar', () => {
    expect(barRatios(days, 'amount')).toEqual([0.25, 1, 0])
    expect(barRatios([day('2026-12-07', 0.001, 10), day('2026-12-08', 100, 10)], 'amount')).toEqual([0.02, 1])
    expect(barRatios(days, 'tokens')).toEqual([0.02, 1, 0])
    expect(barRatios([day('2026-12-07', undefined, 10)], 'amount')).toEqual([0])
  })

  it('nennt je Balken Tag, Betrag und Tokens', () => {
    expect(plain(barName(days[1]!))).toBe('Di., 8. Dez.: 8,00 $ geschätzt, 2,5 Mio. Tokens')
    expect(plain(barName(days[2]!))).toBe('Mi., 9. Dez.: keine Tokens')
    expect(plain(barName(day('2026-12-07', undefined, 400)))).toBe('Mo., 7. Dez.: Preis unbekannt, 400 Tokens')
    expect(plain(barName(day('2026-12-07', 1, 1400, 400)))).toBe(
      'Mo., 7. Dez.: 1,00 $ geschätzt + unbekannt, 1400 Tokens, davon 400 ohne Preis'
    )
    setLanguage('en')
    expect(plain(barName(days[1]!))).toBe('Tue, Dec 8: $8.00 estimated, 2.5M tokens')
  })

  it('nennt ohne Auswahl den höchsten Tag, mit Auswahl den gewählten', () => {
    expect(plain(historyReading(days, 'amount', undefined))).toBe('Höchster Tag: 8. Dez., 8,00 $')
    expect(plain(historyReading(days, 'tokens', undefined))).toBe('Höchster Tag: 8. Dez., 2,5 Mio. Tokens')
    expect(plain(historyReading(days, 'amount', 0))).toBe('Mo., 7. Dez.: 2,00 $ geschätzt, 1000 Tokens')
    expect(historyReading([day('2026-12-07', undefined, 10)], 'amount', undefined)).toBe(
      'Für diese Tage ist kein Preis bekannt.'
    )
  })

  it('weiß, ob der Zeitraum Tokens hat', () => {
    expect(hasTokens(days)).toBe(true)
    expect(hasTokens([day('2026-12-09', 0, 0)])).toBe(false)
    expect(hasTokens([])).toBe(false)
  })

  it('beschriftet die Achse am Anfang, in der Mitte und am Ende', () => {
    expect(axisIndices(0)).toEqual([])
    expect(axisIndices(1)).toEqual([0])
    expect(axisIndices(3)).toEqual([0, 2])
    expect(axisIndices(7)).toEqual([0, 3, 6])
  })

  it('wandert mit Pfeilen, Pos1 und Ende; Esc hebt eine Auswahl auf', () => {
    expect(dayKeyMove('ArrowRight', 2, 7, false)).toBe(3)
    expect(dayKeyMove('ArrowRight', 6, 7, false)).toBe(6)
    expect(dayKeyMove('ArrowLeft', 0, 7, false)).toBe(0)
    expect(dayKeyMove('ArrowLeft', 4, 7, false)).toBe(3)
    expect(dayKeyMove('Home', 4, 7, false)).toBe(0)
    expect(dayKeyMove('End', 1, 7, false)).toBe(6)
    expect(dayKeyMove('Escape', 1, 7, true)).toBeNull()
    expect(dayKeyMove('Escape', 1, 7, false)).toBeUndefined()
    expect(dayKeyMove('ArrowDown', 1, 7, false)).toBeUndefined()
    expect(dayKeyMove('Enter', 1, 7, false)).toBeUndefined()
  })

  it('füllt die Tage eines Zeitraums, Tage ohne Werte mit null', () => {
    expect(lastDays('2026-12-02', 3)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02'])
    expect(fillDays(['2026-12-07', '2026-12-08'], [days[1]!])).toEqual([
      { day: '2026-12-07', amount: { kind: 'known', usd: 0 }, tokens: 0 },
      days[1]
    ])
  })

  it('nennt den Verlauf mit seinem Zeitraum', () => {
    expect(historyLabel('amount', 7)).toBe('Geschätzte Kosten je Tag, letzte 7 Tage')
    expect(historyLabel('tokens', 'all')).toBe('Tokens je Tag, gesamter Zeitraum')
  })
})

describe('Zeiträume', () => {
  it('bietet 7 Tage, 30 Tage und Alles mit ihren Wörtern', () => {
    expect(COST_RANGES.map(rangeChoice)).toEqual(['7 Tage', '30 Tage', 'Alles'])
    expect(rangeSpan(30)).toBe('letzte 30 Tage')
    expect(emptyTitle(7)).toBe('Keine Tokens in den letzten 7 Tagen')
    expect(emptyTitle('all')).toBe('Noch keine Tokens')
    setLanguage('en')
    expect(COST_RANGES.map(rangeChoice)).toEqual(['7 days', '30 days', 'All'])
  })
})
