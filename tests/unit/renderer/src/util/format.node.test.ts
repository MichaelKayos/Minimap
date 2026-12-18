import { afterEach, describe, expect, it } from 'vitest'
import { contextPercent, formatSpan, formatTime, formatWhen } from '@src/renderer/src/util/format'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { attachBuild, reach, stepDuration } from '@src/renderer/src/sessions/start-steps'

describe('Formate in der Sprache der App', () => {
  afterEach(() => setLanguage('de'))

  const time = new Date(2026, 11, 4, 14, 5)
  const step = reach(attachBuild(0), 'drawing', 0).steps[1]!

  it('Deutsch', () => {
    expect(formatTime(time)).toBe('04.12.2026, 14:05')
    expect(stepDuration({ ...step, startedAt: 0 }, 1_500)).toBe('1,5 s')
  })

  it('Englisch, ohne neu anzulegen', () => {
    setLanguage('en')
    expect(formatTime(time)).toBe('Dec 4, 2026, 2:05 PM')
    expect(stepDuration({ ...step, startedAt: 0 }, 1_500)).toBe('1.5 s')
  })
})

describe('Zeitangabe der letzten Aktivität (U24)', () => {
  afterEach(() => setLanguage('de'))

  const now = new Date(2026, 11, 4, 14, 5).getTime()
  const minutes = (n: number): number => now - n * 60_000
  const cases = (): string[] => [
    formatWhen(now - 20_000, now),
    formatWhen(minutes(3), now),
    formatWhen(minutes(150), now),
    formatWhen(new Date(2026, 11, 3, 9, 0).getTime(), now),
    formatWhen(new Date(2026, 10, 18, 14, 20).getTime(), now),
    formatWhen(new Date(2025, 10, 18, 14, 20).getTime(), now)
  ]

  it('Deutsch: eben, Minuten, Stunden, gestern, älter, voriges Jahr', () => {
    expect(cases()).toEqual(['jetzt', 'vor 3 Min.', 'vor 2 Std.', 'gestern', '18. Nov.', '18. Nov. 2025'])
  })

  it('Englisch', () => {
    setLanguage('en')
    expect(cases()).toEqual(['now', '3 min. ago', '2 hr. ago', 'yesterday', 'Nov 18', 'Nov 18, 2025'])
  })

  it('zählt Zeit aus der Zukunft (Uhr verstellt) als jetzt', () => {
    expect(formatWhen(now + 90_000, now)).toBe('jetzt')
  })
})

describe('Beginn und Ende eines Laufs (Q80)', () => {
  afterEach(() => setLanguage('de'))

  const now = new Date(2026, 11, 4, 14, 5).getTime()
  const at = (day: number, hour: number, minute: number, month = 11, year = 2026): number =>
    new Date(year, month, day, hour, minute).getTime()
  const cases = () => [
    formatSpan(at(4, 10, 20), at(4, 10, 21), now),
    formatSpan(at(3, 17, 40), at(3, 18, 55), now),
    formatSpan(at(3, 23, 50), at(4, 0, 10), now),
    formatSpan(at(2, 23, 0), at(3, 1, 0), now),
    formatSpan(at(18, 9, 5, 10), at(18, 10, 18, 10), now),
    formatSpan(at(18, 9, 5, 10, 2025), at(18, 10, 18, 10, 2025), now)
  ]

  it('Deutsch: heute nur Uhrzeiten, sonst der Tag vorn; das Ende mit Tag nur an einem anderen Tag', () => {
    expect(cases()).toEqual([
      { start: '10:20', end: '10:21' },
      { start: 'gestern 17:40', end: '18:55' },
      { start: 'gestern 23:50', end: '00:10' },
      { start: '2. Dez. 23:00', end: 'gestern 01:00' },
      { start: '18. Nov. 09:05', end: '10:18' },
      { start: '18. Nov. 2025 09:05', end: '10:18' }
    ])
  })

  it('Englisch', () => {
    setLanguage('en')
    expect(cases()[1]).toEqual({ start: 'yesterday 5:40 PM', end: '6:55 PM' })
  })
})

describe('Füllstand des Kontexts einer nativen Session (infrastructure/27)', () => {
  afterEach(() => setLanguage('de'))

  it('ohne Messung nichts, unter einem Prozent „<1%“, sonst gerundet in der Sprache der App', () => {
    expect(contextPercent(undefined)).toBeUndefined()
    expect(contextPercent({ used: 1, limit: 1000 })).toBe('<1%')
    expect(contextPercent({ used: 0, limit: 1000 })).toBe('0\u00a0%')
    expect(contextPercent({ used: 48_640, limit: 128_000 })).toBe('38\u00a0%')
    setLanguage('en')
    expect(contextPercent({ used: 48_640, limit: 128_000 })).toBe('38%')
  })
})
