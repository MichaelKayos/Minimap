import { describe, expect, it } from 'vitest'
import { continuedLimit, limitWait } from '@src/shared/autopilot/limit-wait'
import { afterStart, readAutopilotMemory, resumed, ticketsToStart, watchState } from '@src/shared/autopilot/watch'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'

const claude = 'claude'
const quiet = { reading: false }
const known = { instance: claude, at: 100, until: 1000 }
const open = { instance: claude, at: 100 }
const reached = (at: number, until?: number) => ({
  ...quiet,
  reached: { limit: until === undefined ? {} : { until }, at }
})

describe('Wie lange der Autopilot auf das Limit wartet', () => {
  it('endet mit dem gespeicherten Zeitpunkt, ohne dass das Konto etwas Neues meldet', () => {
    expect(limitWait({ limit: known }, claude, quiet, 999)).toEqual(known)
    expect(limitWait({ limit: known }, claude, quiet, 1000)).toBeUndefined()
  })

  it('bleibt ohne Zeitpunkt, auch nach einem zugelassenen Turn, bis zu „Fortsetzen“', () => {
    expect(limitWait({ limit: open }, claude, { ...quiet, allowedAt: 200 }, 1e12)).toEqual(open)
    const memory = continuedLimit({ limit: open }, 300)
    expect(memory).toEqual({ continuedAt: 300 })
    // Dasselbe Limit hält nicht noch einmal an, ein jüngeres schon.
    expect(limitWait(memory, claude, reached(300), 400)).toBeUndefined()
    expect(limitWait(memory, claude, reached(301), 400)).toEqual({ instance: claude, at: 301 })
    expect(limitWait(memory, claude, reached(200, 1000), 400)).toEqual({ instance: claude, at: 200, until: 1000 })
  })

  it('lässt „Fortsetzen“ ein Warten mit Zeitpunkt stehen', () => {
    expect(continuedLimit({ limit: known, continuedAt: 5 }, 300)).toEqual({ limit: known, continuedAt: 5 })
  })

  it('bekommt einen Zeitpunkt, sobald ihn das Konto nennt, und folgt der jüngeren Meldung', () => {
    expect(limitWait({ limit: open }, claude, reached(50, 1000), 400)).toEqual({
      instance: claude,
      at: 50,
      until: 1000
    })
    expect(limitWait({ limit: known }, claude, reached(200, 5000), 400)).toEqual({
      instance: claude,
      at: 200,
      until: 5000
    })
    expect(limitWait({ limit: known }, claude, reached(50), 400)).toEqual(known)
  })

  it('endet mit einem jüngeren zugelassenen Turn, einer neuen Anmeldung oder einem anderen Konto', () => {
    expect(limitWait({ limit: known }, claude, { ...quiet, allowedAt: 99 }, 400)).toEqual(known)
    expect(limitWait({ limit: known }, claude, { ...quiet, allowedAt: 101 }, 400)).toBeUndefined()
    expect(limitWait({ limit: open }, claude, { ...quiet, since: 101 }, 400)).toBeUndefined()
    expect(limitWait({ limit: open }, 'claude:b', quiet, 400)).toBeUndefined()
  })
})

describe('Das Warten im Gedächtnis des Wächters', () => {
  it('liest es nachsichtig: Ungültiges fällt allein weg', () => {
    expect(readAutopilotMemory({ streak: 1, limit: known, continuedAt: 5 })).toEqual({
      streak: 1,
      limit: known,
      continuedAt: 5,
      failures: []
    })
    expect(readAutopilotMemory({ streak: 1, limit: { until: 'morgen' }, continuedAt: 'x' })).toEqual({
      streak: 1,
      failures: []
    })
  })

  it('startet nichts und zeigt der Oberfläche nur den Zeitpunkt', () => {
    const facts = {
      queue: {
        trigger: { kind: 'set' as const, column: 'ready' },
        pickable: [],
        held: [],
        unpicked: [],
        claimed: [],
        stuck: []
      },
      config: { ...DEFAULT_AUTOPILOT, on: true },
      memory: { streak: 0, failures: [], limit: known },
      starting: new Set<string>(),
      settling: [],
      running: new Set<never>()
    }
    expect(ticketsToStart(facts)).toEqual([])
    expect(watchState(facts).limit).toEqual({ until: 1000 })
    expect(watchState({ ...facts, memory: { ...facts.memory, limit: open } }).limit).toEqual({})
  })

  it('zählt einen Start am Limit nicht zu den Fehlstarts, das Ticket startet aber nicht von selbst neu', () => {
    const result = { reason: 'start-failed' as const, failure: 'rate-limited' as const }
    const memory = afterStart({ streak: 2, failures: [] }, 'a.md', result, { now: 1, manual: false })
    expect(memory).toEqual({ streak: 2, failures: [{ ticket: 'a.md', at: 1, ...result }] })
    expect(resumed({ ...memory, limit: open }, 7)).toMatchObject({ streak: 0, continuedAt: 7 })
  })
})
