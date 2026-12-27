/** Der Halt eines Laufs für eine Fastlane, rein gerechnet (workflows/89). */
import { describe, expect, it } from 'vitest'
import { changedRun, clockAt, inHalt, isHalted, withHalts } from '@src/shared/autopilot/run-halt'
import { readAutopilotRuns, type AutopilotRun } from '@src/shared/autopilot/runs'
import type { AutopilotQueue } from '@src/shared/autopilot/queue'

const run = (changes: Partial<AutopilotRun> = {}): AutopilotRun => ({
  ticket: 'a',
  start: 1,
  result: 'running',
  ...changes
})
const halt = { phase: 'halted' as const, at: 5 }

describe('Der Halt am Lauf', () => {
  it('übersteht das Speichern; alte Einträge ohne ihn bleiben lesbar', () => {
    const stored = [run(), run({ halt, takenOver: true })]
    expect(readAutopilotRuns(JSON.parse(JSON.stringify(stored)))).toEqual(stored)
  })

  it('spricht nur für einen offenen Lauf; geweckt ruht er nicht mehr', () => {
    expect([run({ halt }), run({ halt, end: 9 }), run()].map(inHalt)).toEqual([true, false, false])
    expect(isHalted(run({ halt }))).toBe(true)
    expect(isHalted(run({ halt: { phase: 'woken', at: 5 } }))).toBe(false)
  })

  it('ändert keinen Lauf, der inzwischen zu Ende ist', () => {
    const ended = [run({ end: 9 })]
    expect(changedRun(ended, run(), { halt })).toBe(ended)
    expect(changedRun([run()], run(), { halt })).toEqual([run({ halt })])
  })

  it('zählt nicht als Arbeitszeit', () => {
    const clock = { worked: 100, at: 1000, working: true }
    const stopped = clockAt({ start: 1, clock }, 1500, false)
    expect(stopped).toEqual({ worked: 600, at: 1500, working: false })
    expect(clockAt({ start: 1, clock: stopped }, 9000, true)).toEqual({ worked: 600, at: 9000, working: true })
  })

  it('macht sein Ticket in der Warteschlange beansprucht, nicht abholbar oder hängengeblieben', () => {
    const row = (path: string) => ({ ticket: { path } })
    const queue = {
      pickable: [row('a'), row('b')],
      unpicked: [],
      stuck: [row('c')],
      claimed: [],
      held: []
    } as unknown as AutopilotQueue
    expect(withHalts(queue, [])).toBe(queue)
    expect(withHalts(queue, ['a', 'c'])).toMatchObject({
      pickable: [row('b')],
      stuck: [],
      claimed: [row('c')],
      held: [{ ...row('a'), reason: 'live' }]
    })
  })
})
