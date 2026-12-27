import { describe, expect, it } from 'vitest'
import { countedChanges, readRunCounts } from '@src/shared/autopilot/run-counts'
import type { AutopilotRun } from '@src/shared/autopilot/runs'

const MINUTE = 60_000
const START = Date.UTC(2026, 11, 23, 10)

const run = (fields: Partial<AutopilotRun> = {}): AutopilotRun => ({
  ticket: '.scratch/f/issues/01-t.md',
  start: START,
  result: 'running',
  ...fields
})
const ended = (result: AutopilotRun['result'], minutes: number, fields: Partial<AutopilotRun> = {}) => {
  const start = fields.start ?? START
  return run({ ...fields, start, result, end: start + minutes * MINUTE })
}
const weekOf = (start: number) => Object.keys(countedChanges({}, [], [ended('stuck', 1, { start })]))

describe('Summen der Läufe je Kalenderwoche', () => {
  it('zählt je Ergebniswort und die Läufe über 60 Minuten, offene nicht', () => {
    const runs = [
      ended('in-review', 60),
      ended('in-review', 61, { ticket: 'b' }),
      ended('stuck', 90, { ticket: 'c' }),
      ended('start-failed', 0, { ticket: 'd' }),
      run({ ticket: 'e' })
    ]
    expect(countedChanges({}, [], runs)).toEqual({
      '2026-W52': { runs: { 'in-review': 2, stuck: 1, 'start-failed': 1 }, long: { 'in-review': 1, stuck: 1 } }
    })
  })

  it('misst die Schwelle an der Arbeitszeit: Langes Warten macht einen Lauf nicht lang', () => {
    const clock = { worked: 20 * MINUTE, at: START + 20 * MINUTE, working: false }
    const waited = ended('in-review', 140, { clock })
    const worked = ended('stuck', 140, { ticket: 'b', clock: { ...clock, at: START + 95 * MINUTE, working: true } })
    expect(countedChanges({}, [], [waited, worked])['2026-W52']).toEqual({
      runs: { 'in-review': 1, stuck: 1 },
      long: { stuck: 1 }
    })
  })

  it('zählt einen Lauf beim Ende und danach nicht wieder', () => {
    const done = ended('stuck', 5)
    const counts = countedChanges({}, [run()], [done])
    expect(counts).toEqual({ '2026-W52': { runs: { stuck: 1 }, long: {} } })
    expect(countedChanges(counts, [done], [{ ...done, cleanedAt: START }])).toBe(counts)
    expect(countedChanges(counts, [done], [])).toBe(counts)
  })

  it('lässt nach einer späten Prüfung das letzte Wort gelten, mit der Dauer bis zum ersten Ende', () => {
    const short = ended('stuck', 5)
    const long = ended('check-red', 70, { ticket: 'b' })
    const counts = countedChanges({}, [], [short, long])
    const late = [ended('in-review', 300), ended('in-review', 300, { ticket: 'b' })]
    expect(countedChanges(counts, [short, long], late)).toEqual({
      '2026-W52': { runs: { 'in-review': 2 }, long: { 'in-review': 1 } }
    })
  })

  it('zählt einen Grenzstopp auch nach einer späten Prüfung als Grenzstopp', () => {
    const stopped = ended('limit-stopped', 30, { limit: 'time' })
    const reviewed = ended('in-review', 300, { limit: 'time' })
    const counts = countedChanges({}, [run()], [stopped])
    expect(counts).toEqual({ '2026-W52': { runs: { 'limit-stopped': 1 }, long: {} } })
    expect(countedChanges(counts, [stopped], [reviewed])).toBe(counts)
    expect(countedChanges({}, [], [reviewed])['2026-W52']?.runs).toEqual({ 'limit-stopped': 1 })
  })

  it('berichtigt nichts, wenn die Woche des Laufs nicht mehr im Protokoll steht', () => {
    const counts = {}
    expect(countedChanges(counts, [ended('stuck', 5)], [ended('in-review', 9)])).toBe(counts)
  })

  it.each([
    [Date.UTC(2024, 11, 29, 23, 59), '2024-W52'],
    [Date.UTC(2024, 11, 30), '2025-W01'],
    [Date.UTC(2026, 0, 1), '2026-W01'],
    [Date.UTC(2026, 11, 31), '2026-W53'],
    [Date.UTC(2027, 0, 3, 23, 59), '2026-W53'],
    [Date.UTC(2027, 0, 4), '2027-W01']
  ])('ordnet %d der ISO-Woche %s zu (UTC)', (start, week) => {
    expect(weekOf(start)).toEqual([week])
  })

  it('zählt einen Lauf über Neujahr in der Woche seines Starts', () => {
    const start = Date.UTC(2027, 0, 3, 23, 59)
    expect(Object.keys(countedChanges({}, [], [ended('in-review', 90, { start })]))).toEqual(['2026-W53'])
  })

  it('hält die neuesten 52 Wochen', () => {
    const runs = Array.from({ length: 54 }, (_, at) =>
      ended('stuck', 1, { start: START - at * 7 * 24 * 60 * MINUTE, ticket: `t${at}` })
    )
    const weeks = Object.keys(countedChanges({}, [], runs))
    expect(weeks).toHaveLength(52)
    expect(weeks[0]).toBe('2026-W01')
    expect(weeks.at(-1)).toBe('2026-W52')
  })

  it('liest nachsichtig: Ungültiges fällt einzeln weg', () => {
    expect(readRunCounts('kaputt')).toEqual({})
    expect(
      readRunCounts({
        '2026-W51': { runs: { stuck: 2, 'in-review': -1, fremd: 3 } },
        '2026-W52': { runs: { stuck: 1 }, long: { stuck: 1.5 } },
        'letzte Woche': { runs: { stuck: 1 }, long: {} },
        '2026-W50': 7
      })
    ).toEqual({ '2026-W51': { runs: { stuck: 2 }, long: {} }, '2026-W52': { runs: { stuck: 1 }, long: {} } })
  })
})
