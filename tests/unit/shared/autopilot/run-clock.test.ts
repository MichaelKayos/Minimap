import { describe, expect, it } from 'vitest'
import { clockedRuns } from '@src/shared/autopilot/run-clock'
import type { AutopilotRun } from '@src/shared/autopilot/runs'
import { sid } from '@tests/fakes/session-id'

const LIMIT = 120
type Reading = Parameters<typeof clockedRuns>[1]
type Status = Reading['sessions'][number]['status']

const run = (fields: Partial<AutopilotRun> = {}): AutopilotRun => ({
  ticket: 't',
  sessionId: sid('s'),
  start: 0,
  result: 'running',
  ...fields
})
/** Liest bei `now`; ab Werk ist das Fenster seit dem Start offen. */
const read = (runs: readonly AutopilotRun[], status: Status, now: number, fields: Partial<Reading> = {}) =>
  clockedRuns(runs, {
    sessions: [{ id: sid('s'), status, lastActivity: now }],
    deciding: [],
    seenSince: now,
    watchedSince: 0,
    limit: LIMIT,
    now,
    ...fields
  })
const clockAfter = (...args: Parameters<typeof read>) => read(...args)[0]!.clock
const clocked = (worked: number, at: number, working: boolean) => run({ clock: { worked, at, working } })

describe('Arbeitszeit bei offenem Fenster', () => {
  it('zählt eine Spanne nach dem Stand an ihrem Anfang', () => {
    expect(clockAfter([clocked(5, 10, true)], 'needs-you', 40)).toEqual({ worked: 35, at: 40, working: false })
    expect(clockAfter([clocked(35, 40, false)], 'running', 400)).toEqual({ worked: 35, at: 400, working: true })
  })

  it.each(['needs-you', 'free', 'ended'] as const)('steht bei %s', (status) => {
    expect(clockAfter([clocked(0, 0, true)], status, 10)).toEqual({ worked: 10, at: 10, working: false })
  })

  it('steht, solange eine Entscheidung offen ist, auch nach `/bg` unter neuer ID', () => {
    expect(clockAfter([clocked(0, 0, true)], 'running', 10, { deciding: ['s'] })).toMatchObject({ working: false })
    const sessions = [{ id: sid('neu'), replaces: [sid('s')], status: 'running' as const, lastActivity: 0 }]
    expect(clockAfter([clocked(0, 0, true)], 'running', 10, { sessions, deciding: ['neu'] })).toMatchObject({
      working: false
    })
  })

  it('ändert ohne Wechsel, bei unbekanntem Status, ohne Session und an fremden Läufen nichts', () => {
    const runs = [clocked(5, 10, true), run({ end: 3, result: 'stuck' }), run({ start: 50 })]
    expect(read(runs, 'running', 40)).toBe(runs)
    expect(read(runs, undefined, 40)).toBe(runs)
    expect(read(runs, 'needs-you', 40, { sessions: [] })).toBe(runs)
  })
})

describe('Die Uhr des Rechners geht zurück', () => {
  it('zählt ab jetzt weiter und behält die gearbeitete Zeit', () => {
    expect(clockAfter([clocked(5, 100, true)], 'running', 40)).toEqual({ worked: 5, at: 40, working: true })
    expect(clockAfter([clocked(5, 100, true)], 'needs-you', 40)).toEqual({ worked: 5, at: 40, working: false })
  })

  it('auch vor den Start des Laufs', () => {
    const runs = [run({ start: 90, clock: { worked: 5, at: 100, working: true } })]
    expect(clockAfter(runs, 'running', 40)).toEqual({ worked: 5, at: 40, working: true })
  })
})

describe('Lauf ohne Uhr', () => {
  it('zählt ab dem Start, höchstens die halbe Grenze', () => {
    expect(clockAfter([run()], 'running', 20)).toEqual({ worked: 20, at: 20, working: true })
    expect(clockAfter([run()], 'running', 999)).toEqual({ worked: 60, at: 999, working: true })
    expect(clockAfter([run()], 'needs-you', 999)).toEqual({ worked: 60, at: 999, working: false })
  })
})

describe('Spanne ohne offenes Fenster', () => {
  const gap = { watchedSince: 500 }

  it('zählt ganz, wenn die Session davor und danach arbeitet', () => {
    expect(clockAfter([clocked(5, 10, true)], 'running', 510, gap)).toEqual({ worked: 505, at: 510, working: true })
  })

  it('zählt nur bis zur letzten Aktivität, wenn sie danach wartet', () => {
    const sessions = [{ id: sid('s'), status: 'needs-you' as const, lastActivity: 30 }]
    expect(clockAfter([clocked(5, 10, true)], 'needs-you', 510, { ...gap, sessions })).toEqual({
      worked: 25,
      at: 510,
      working: false
    })
  })

  it('zählt nicht, wenn sie davor wartete', () => {
    expect(clockAfter([clocked(5, 10, false)], 'running', 510, gap)).toEqual({ worked: 5, at: 510, working: true })
  })
})
