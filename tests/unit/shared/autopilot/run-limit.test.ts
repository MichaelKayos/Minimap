import { describe, expect, it } from 'vitest'
import { DEFAULT_AUTOPILOT, readAutopilotConfig } from '@src/shared/autopilot/config'
import { limitDeadlines, limitMinutes, limitStreak } from '@src/shared/autopilot/run-limit'
import {
  MAX_RUNS,
  limitStopped,
  observedRuns,
  readAutopilotRuns,
  runsView,
  startedRun,
  type AutopilotRun
} from '@src/shared/autopilot/runs'
import { readAutopilotMemory, resumed, type AutopilotMemory } from '@src/shared/autopilot/watch'
import { defaultConfig } from '@src/shared/workflow/config'
import { sid } from '@tests/fakes/session-id'
import { ticket } from '../../builders'

const path = '.scratch/f/issues/01-t.md'
const run = (fields: Partial<AutopilotRun> = {}): AutopilotRun => ({
  ticket: path,
  sessionId: sid('s'),
  worktree: '/wt/f-01',
  start: 1,
  result: 'running',
  ...fields
})
const stopped = (fields: Partial<AutopilotRun> = {}) =>
  run({ result: 'limit-stopped', limit: 'time', end: 9, ...fields })

describe('Verlauf mit Grenzstopp', () => {
  it('liest die Art der Grenze, und einen alten Verlauf ohne sie', () => {
    expect(readAutopilotRuns([stopped(), run({ result: 'stuck', end: 2 })])).toEqual([
      expect.objectContaining({ result: 'limit-stopped', limit: 'time' }),
      expect.not.objectContaining({ limit: expect.anything() })
    ])
  })

  it('lässt eine unbekannte Art der Grenze weg, der Lauf bleibt', () => {
    const read = readAutopilotRuns([{ ...stopped(), limit: 'cost' }])
    expect(read).toEqual([expect.objectContaining({ result: 'limit-stopped' })])
    expect(read[0]!.limit).toBeUndefined()
  })

  it('gibt die Art der Grenze an die Oberfläche', () => {
    const clock = { worked: 1, at: 2, working: false }
    expect(runsView([stopped({ clock })])).toEqual([stopped()])
  })

  it('beendet nur einen offenen Lauf', () => {
    expect(limitStopped([run()], run(), 'time', 9)).toEqual([stopped()])
    const ended = [run({ result: 'in-review', end: 3 })]
    expect(limitStopped(ended, run(), 'time', 9)).toBe(ended)
  })

  it('macht den Lauf in Prüfung, wenn dieselbe Session das Ticket doch dorthin bringt; die Grenze bleibt', () => {
    const workflow = defaultConfig(
      { inbox: 'I', clarify: 'K', ready: 'R', build: 'B', verify: 'V', closed: 'C' },
      'P',
      'F',
      'B'
    )
    const observation = {
      workflow,
      tickets: [ticket({ path, number: '01', stage: 'verify' })],
      sessions: [{ id: sid('s'), status: 'free' as const }],
      pending: [],
      stuck: [],
      seenSince: 20,
      now: 20
    }
    expect(observedRuns([stopped()], observation)).toEqual([stopped({ result: 'in-review', end: 20 })])
  })

  it('behält beim Kürzen den Grenzstopp, der sein Ticket zurückhält', () => {
    const others = Array.from({ length: MAX_RUNS - 1 }, (_, at) =>
      run({ ticket: `t${at}`, start: at + 2, end: at + 2, result: 'in-review' })
    )
    const next = startedRun(
      [stopped(), ...others],
      'neu',
      { sessionId: sid('n'), worktree: '/n' },
      { now: 99, manual: false }
    )
    expect(next).toHaveLength(MAX_RUNS)
    expect([next[0]!.ticket, next[1]!.ticket, next.at(-1)!.ticket]).toEqual([path, 't1', 'neu'])
  })
})

describe('Grenze und Reihe', () => {
  it('gilt ab Werk mit 120 Minuten; ein ungültiger Wert fällt darauf zurück', () => {
    expect(limitMinutes(DEFAULT_AUTOPILOT)).toBe(120)
    expect(readAutopilotConfig({ timeLimit: 45 }).timeLimit).toBe(45)
    for (const timeLimit of [0, 9, 1441, 30.5, '60', null])
      expect(limitMinutes(readAutopilotConfig({ timeLimit }))).toBe(120)
  })

  it('nennt die Fristen offener Läufe, deren Uhr läuft; über der Grenze sieht der Wächter nach einer Minute wieder nach', () => {
    const minute = 60_000
    const config = { timeLimit: 60 }
    const runs = [run({ start: 50 * minute }), stopped({ start: 90 * minute })]
    expect(limitDeadlines(runs, config, 60 * minute)).toEqual([{ until: 110 * minute }])
    const waited = run({ start: 0, clock: { worked: 20 * minute, at: 100 * minute, working: true } })
    expect(limitDeadlines([waited], config, 110 * minute)).toEqual([{ until: 140 * minute }])
    const waiting = run({ clock: { worked: 20 * minute, at: 100 * minute, working: false } })
    expect(limitDeadlines([waiting], config, 110 * minute)).toEqual([])
    const over = run({ start: 0 })
    expect(limitDeadlines([over], config, 60 * minute)).toEqual([{ until: 61 * minute }])
    expect(limitDeadlines([over], config, 60 * minute, [{ ticket: path, start: 0, reason: 'busy' }])).toEqual([])
  })

  it('zählt Grenzstopps in Folge nach ihrem Ende, seit dem letzten „Fortsetzen“', () => {
    const runs = [stopped({ end: 5 }), run({ result: 'in-review', end: 2 }), stopped({ end: 3 }), run()]
    expect(limitStreak(runs)).toBe(2)
    expect(limitStreak(runs, 3)).toBe(1)
    expect(limitStreak([...runs, run({ result: 'start-failed', end: 6 })])).toBe(0)
    expect(limitStreak([])).toBe(0)
  })
})

describe('Gedächtnis', () => {
  it('liest gescheiterte Stopps und das letzte „Fortsetzen“, Ungültiges fällt weg', () => {
    const memory = {
      streak: 0,
      failures: [],
      paused: { reason: 'limit-stops', at: 3 },
      stopping: [{ ticket: path, start: 2, minutes: 120 }],
      stopFailures: [{ ticket: path, start: 1, reason: 'busy' }],
      limitsSince: 2
    }
    expect(readAutopilotMemory(memory)).toEqual(memory)
    const mixed = [{ ticket: path }, ...memory.stopFailures!, 'x']
    expect(readAutopilotMemory({ ...memory, stopping: [...memory.stopping!, 1], stopFailures: mixed })).toEqual(memory)
    expect(readAutopilotMemory({ ...memory, stopping: 'x', stopFailures: 'x', limitsSince: 'x' })).toEqual({
      streak: 0,
      failures: [],
      paused: memory.paused
    })
  })
})

describe('Fortsetzen mit Limit des Kontos und Zeitgrenze', () => {
  it('behält „Fortsetzen“ ein Limit des Kontos mit Zeitpunkt und die gescheiterten Stopps, ohne Zeitpunkt endet das Warten', () => {
    const stopFailures = [{ ticket: '.scratch/f/issues/01-t.md', start: 1, reason: 'busy' as const }]
    const kept: AutopilotMemory = { streak: 0, failures: [], stopFailures, limitsSince: 2 }
    const timed = { instance: 'claude', at: 3, until: 99 }
    expect(resumed({ ...kept, limit: timed }, 5)).toEqual({ ...kept, limit: timed, limitsSince: 5 })
    expect(resumed({ ...kept, limit: { instance: 'claude', at: 3 } }, 5)).toEqual({
      ...kept,
      limitsSince: 5,
      continuedAt: 5
    })
  })
})
