import { afterEach, describe, expect, it } from 'vitest'
import { formatTime } from './format'
import { setLanguage } from './i18n'
import { attachBuild, reach, stepDuration } from './start-steps'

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
