import { describe, expect, it } from 'vitest'
import {
  ACTIVE_POLL_MS,
  QUIET_AFTER_MS,
  QUIET_POLL_MS,
  nextPollInMs,
  type PollMoment
} from '../../../../src/shared/sessions/poll-interval'

const moment = (part: Partial<PollMoment>): PollMoment => ({
  focused: false,
  quietForMs: 0,
  sinceLastPollMs: 0,
  event: false,
  ...part
})

describe('nextPollInMs', () => {
  it('mit Fokus bleibt es bei 2 Sekunden, auch nach langer Ruhe (heutiger Takt)', () => {
    expect(ACTIVE_POLL_MS).toBe(2_000)
    expect(nextPollInMs(moment({ focused: true, quietForMs: 3_600_000 }))).toBe(2_000)
  })

  it('ohne Fokus gilt 2 Sekunden, bis 30 Sekunden nichts geändert wurde', () => {
    expect(nextPollInMs(moment({ quietForMs: QUIET_AFTER_MS - 1 }))).toBe(ACTIVE_POLL_MS)
    expect(nextPollInMs(moment({ quietForMs: QUIET_AFTER_MS }))).toBe(QUIET_POLL_MS)
  })

  it('ein Ereignis holt die Abfrage auf das Intervall mit Fokus zurück', () => {
    expect(nextPollInMs(moment({ quietForMs: 600_000, event: true }))).toBe(ACTIVE_POLL_MS)
  })

  it('zieht ab, was seit der letzten Abfrage vergangen ist, und wird nie negativ', () => {
    expect(nextPollInMs(moment({ quietForMs: 600_000, sinceLastPollMs: 4_000 }))).toBe(6_000)
    expect(nextPollInMs(moment({ quietForMs: 600_000, event: true, sinceLastPollMs: 1_500 }))).toBe(500)
    expect(nextPollInMs(moment({ focused: true, sinceLastPollMs: 9_000 }))).toBe(0)
  })

  it('nie schneller als das Intervall mit Fokus: kein Ereignis verkürzt es darunter', () => {
    for (const focused of [true, false]) {
      for (const event of [true, false]) {
        expect(nextPollInMs(moment({ focused, event, quietForMs: 0, sinceLastPollMs: 0 }))).toBeGreaterThanOrEqual(
          ACTIVE_POLL_MS
        )
      }
    }
  })
})
