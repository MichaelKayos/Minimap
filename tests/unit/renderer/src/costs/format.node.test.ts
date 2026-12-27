import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import {
  amountOf,
  amountParts,
  basisLabel,
  formatAmount,
  formatCount,
  formatDay,
  formatDuration,
  formatShare,
  formatTokens,
  formatUsd,
  shareRatio
} from '@src/renderer/src/costs/format'

/** `Intl` trennt Zahl und Einheit mit einem geschützten Leerzeichen. */
const plain = (text: string) => text.replace(/\u00a0/g, ' ')

afterEach(() => setLanguage('de'))

describe('Beträge in USD (kosten/06)', () => {
  it('schreibt Dollar je Sprache, einen Betrag unter einem Cent als „< 0,01 $“', () => {
    setLanguage('de')
    expect(plain(formatUsd(1234.5))).toBe('1.234,50 $')
    expect(plain(formatUsd(0))).toBe('0,00 $')
    expect(plain(formatUsd(0.004))).toBe('< 0,01 $')
    setLanguage('en')
    expect(plain(formatUsd(1234.5))).toBe('$1,234.50')
    expect(plain(formatUsd(0.004))).toBe('< $0.01')
  })

  it('nennt einen unbekannten Preis in Worten, nie als 0,00 $', () => {
    expect(plain(formatAmount({ kind: 'unknown' }))).toBe('Preis unbekannt')
    expect(plain(formatAmount({ kind: 'partial', usd: 2 }))).toBe('2,00 $ + unbekannt')
    expect(plain(formatAmount({ kind: 'known', usd: 2 }))).toBe('2,00 $')
    expect(amountParts({ kind: 'unknown' })).toEqual({ unknown: 'Preis unbekannt' })
    expect(amountParts({ kind: 'partial', usd: 2 })).toEqual({ money: '2,00\u00a0$', unknown: '+ unbekannt' })
    setLanguage('en')
    expect(plain(formatAmount({ kind: 'unknown' }))).toBe('Price unknown')
    expect(plain(formatAmount({ kind: 'partial', usd: 2 }))).toBe('$2.00 + unknown')
  })

  it('leitet die Art des Betrags aus Tokens ohne Preis ab', () => {
    expect(amountOf(3, 0, 100)).toEqual({ kind: 'known', usd: 3 })
    expect(amountOf(3, 10, 100)).toEqual({ kind: 'partial', usd: 3 })
    expect(amountOf(0, 100, 100)).toEqual({ kind: 'unknown' })
    expect(amountOf(0, 0, 0)).toEqual({ kind: 'known', usd: 0 })
  })

  it('sagt, ob ein Betrag geschätzt oder gemeldet ist', () => {
    expect(basisLabel('estimated')).toBe('geschätzt')
    expect(basisLabel('reported')).toBe('gemeldet')
    setLanguage('en')
    expect(basisLabel('reported')).toBe('reported')
  })
})

describe('Tokens und Zahlen', () => {
  it('kürzt große Zahlen je Sprache', () => {
    expect(plain(formatTokens(1_234_567))).toBe('1,2 Mio.')
    expect(plain(formatTokens(950))).toBe('950')
    setLanguage('en')
    expect(plain(formatTokens(1_234_567))).toBe('1.2M')
    expect(plain(formatTokens(12_345))).toBe('12.3K')
  })

  it('schreibt Zahlen mit Tausendertrennzeichen', () => {
    expect(plain(formatCount(12345))).toBe('12.345')
    setLanguage('en')
    expect(plain(formatCount(12345))).toBe('12,345')
  })
})

describe('Dauer', () => {
  it('schreibt Stunden, Minuten und Sekunden', () => {
    expect(plain(formatDuration(4_800_000))).toBe('1 h 20 min')
    expect(plain(formatDuration(3_600_000))).toBe('1 h')
    expect(plain(formatDuration(754_000))).toBe('12 min')
    expect(plain(formatDuration(45_400))).toBe('45 s')
    expect(plain(formatDuration(300))).toBe('< 1 s')
    expect(plain(formatDuration(0))).toBe('0 s')
  })

  it('kennzeichnet eine Dauer aus Zeitstempeln und lässt eine fehlende leer', () => {
    expect(plain(formatDuration(60_000, { fromTimestamps: true }))).toBe('1 min, aus Zeitstempeln')
    expect(plain(formatDuration(undefined))).toBe('–')
    setLanguage('en')
    expect(plain(formatDuration(60_000, { fromTimestamps: true }))).toBe('1 min, from timestamps')
  })
})

describe('Anteile', () => {
  it('rechnet den Anteil zwischen 0 und 1, ohne Ganzes 0', () => {
    expect(shareRatio(25, 100)).toBe(0.25)
    expect(shareRatio(5, 0)).toBe(0)
    expect(shareRatio(150, 100)).toBe(1)
    expect(shareRatio(-1, 100)).toBe(0)
  })

  it('schreibt den Anteil in Prozent, einen kleinen als „< 1 %“', () => {
    expect(plain(formatShare(0.123))).toBe('12 %')
    expect(plain(formatShare(0.001))).toBe('< 1 %')
    expect(plain(formatShare(0))).toBe('0 %')
    setLanguage('en')
    expect(plain(formatShare(0.123))).toBe('12%')
    expect(plain(formatShare(0.001))).toBe('< 1%')
  })
})

describe('Tage', () => {
  it('schreibt einen Kalendertag ohne Verschiebung durch die Zeitzone', () => {
    expect(plain(formatDay('2026-12-08', 'short'))).toBe('8. Dez.')
    expect(plain(formatDay('2026-12-08', 'long'))).toBe('8. Dezember 2026')
    expect(plain(formatDay('2026-12-08', 'weekday'))).toBe('Di., 8. Dez.')
    setLanguage('en')
    expect(plain(formatDay('2026-12-08', 'weekday'))).toBe('Tue, Dec 8')
  })

  it('gibt einen unlesbaren Tag unverändert zurück', () => {
    expect(plain(formatDay('unknown', 'short'))).toBe('unknown')
  })
})
