import { afterEach, describe, expect, it } from 'vitest'
import { formatTime, formatWhen } from '../../../../../src/renderer/src/shell/format'
import { setLanguage } from '../../../../../src/renderer/src/composables/use-i18n'
import { attachBuild, reach, stepDuration } from '../../../../../src/renderer/src/sessions/start-steps'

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
