// Ticket 56: die gerechnete Zeitachse eines Ausfalls mit synthetischen Werten. Keine Uhr, kein Warten, kein Dienst:
// Startzeit eines Versuchs ist die bisherige Dauer plus Pause, ein Versuch gelingt ab der Erholungszeit.
import { describe, expect, it } from 'vitest'
import { failureAttempts, failureOutcomeOf, failureTimelineOf } from '@src/shared/interactions/quick/failure-timeline'

const service = { attemptMs: 800, recoveryMs: 2_100 }

describe('Zeitachse eines Ausfalls', () => {
  it('startet bei 800 ms Versuch, 250 ms Pause und Erholung ab 2100 ms Versuch drei nach 2100 ms, Ende 2900 ms', () => {
    expect(failureAttempts({ ...service, tries: 3, pauseMs: 250 })).toEqual({
      attempts: [
        { number: 1, startMs: 0, endMs: 800, ok: false },
        { number: 2, startMs: 1_050, endMs: 1_850, ok: false },
        { number: 3, startMs: 2_100, endMs: 2_900, ok: true }
      ]
    })
    expect(failureTimelineOf(service, { strategy: 'retry', retries: 2, pauseMs: 250 })).toEqual({
      attempts: [
        { number: 1, startMs: 0, endMs: 800, ok: false },
        { number: 2, startMs: 1_050, endMs: 1_850, ok: false },
        { number: 3, startMs: 2_100, endMs: 2_900, ok: true }
      ],
      outcome: { kind: 'recovered', atMs: 2_900 }
    })
  })

  it('hört nach dem ersten Erfolg auf, auch wenn noch Wiederholungen übrig sind', () => {
    const timeline = failureTimelineOf(service, { strategy: 'retry', retries: 5, pauseMs: 250 })
    expect('attempts' in timeline && timeline.attempts.map((attempt) => attempt.number)).toEqual([1, 2, 3])
  })

  it('scheitert unmittelbar vor der Erholung: Start 2100 ms bei Erholung ab 2101 ms ist eine Zeitüberschreitung', () => {
    expect(
      failureTimelineOf({ attemptMs: 800, recoveryMs: 2_101 }, { strategy: 'retry', retries: 2, pauseMs: 250 })
    ).toEqual({
      attempts: [
        { number: 1, startMs: 0, endMs: 800, ok: false },
        { number: 2, startMs: 1_050, endMs: 1_850, ok: false },
        { number: 3, startMs: 2_100, endMs: 2_900, ok: false }
      ],
      outcome: { kind: 'aborted', atMs: 2_900 }
    })
  })

  it('gelingt bei Erholung ab 0 ms schon im ersten Versuch', () => {
    expect(failureTimelineOf({ attemptMs: 800, recoveryMs: 0 }, { strategy: 'abort' })).toEqual({
      attempts: [{ number: 1, startMs: 0, endMs: 800, ok: true }],
      outcome: { kind: 'recovered', atMs: 800 }
    })
  })

  it('macht bei Abbruch und lokaler Kopie genau einen Versuch; danach Abbruch bzw. Kopie', () => {
    expect(failureTimelineOf(service, { strategy: 'abort' })).toEqual({
      attempts: [{ number: 1, startMs: 0, endMs: 800, ok: false }],
      outcome: { kind: 'aborted', atMs: 800 }
    })
    expect(failureTimelineOf(service, { strategy: 'cache' })).toEqual({
      attempts: [{ number: 1, startMs: 0, endMs: 800, ok: false }],
      outcome: { kind: 'cached', atMs: 800 }
    })
  })

  it('ergibt bei null Versuchen eine leere Folge ohne Ergebnis, ohne Fehler', () => {
    expect(failureAttempts({ ...service, tries: 0, pauseMs: 250 })).toEqual({ attempts: [] })
    expect(failureOutcomeOf('retry', [])).toBeUndefined()
    expect(failureOutcomeOf('cache', [])).toBeUndefined()
  })

  it.each([
    ['negative Pause', { ...service, tries: 3, pauseMs: -1 }, 'pauseMs'],
    ['Pause mit Bruchteil', { ...service, tries: 3, pauseMs: 2.5 }, 'pauseMs'],
    ['Pause NaN', { ...service, tries: 3, pauseMs: Number.NaN }, 'pauseMs'],
    ['Pause unendlich', { ...service, tries: 3, pauseMs: Number.POSITIVE_INFINITY }, 'pauseMs'],
    ['Pause über der Grenze', { ...service, tries: 3, pauseMs: 10_010 }, 'pauseMs'],
    ['Pause außerhalb des Rasters', { ...service, tries: 3, pauseMs: 255 }, 'pauseMs'],
    ['Versuch ohne Dauer', { ...service, attemptMs: 0, tries: 3, pauseMs: 250 }, 'attemptMs'],
    ['negative Erholung', { ...service, recoveryMs: -5, tries: 3, pauseMs: 250 }, 'recoveryMs'],
    ['negative Versuchszahl', { ...service, tries: -1, pauseMs: 250 }, 'tries'],
    ['zu viele Versuche', { ...service, tries: 12, pauseMs: 250 }, 'tries']
  ])('weist %s als ungültigen Wartewert mit Feld ab, ohne Zeitachse', (_name, input, field) => {
    expect(failureAttempts(input)).toEqual({ reason: 'invalid_wait', field })
  })

  it('weist ungültige Werte der Strategie ebenso ab', () => {
    expect(failureTimelineOf(service, { strategy: 'retry', retries: 0, pauseMs: 250 })).toEqual({
      reason: 'invalid_wait',
      field: 'retries'
    })
    expect(failureTimelineOf(service, { strategy: 'retry', retries: 2, pauseMs: -250 })).toEqual({
      reason: 'invalid_wait',
      field: 'pauseMs'
    })
  })
})
