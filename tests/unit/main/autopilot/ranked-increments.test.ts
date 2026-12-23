import { describe, expect, it, vi } from 'vitest'
import { ENV, path, settled, started, ticket, world, worktreeOf } from './watcher-world'
import type { IncrementPlan } from '@src/main/ports/increment-plan'

function planned(...ids: string[]): IncrementPlan {
  const ready = new Map(
    ids.map((id) => [
      path(id),
      {
        binding: { id, head: 'a'.repeat(40), branch: 'topic/' + id, contextId: 'work' + id },
        link: vi.fn(async () => true)
      }
    ])
  )
  return { managed: new Set([path('01'), path('02'), path('03')]), ready }
}

function setup() {
  const w = world()
  w.board.autopilot = false
  w.board.tickets = ['01', '02', '03'].map((n) =>
    ticket(n, { status: 'ready-for-agent', type: 'task', hash: 'hash' + n })
  )
  const schedule = vi.fn(async () => planned('03', '01'))
  w.deps.increments = schedule
  w.open()
  return { ...w, schedule }
}

describe('Automatische Auswahl im PR-Rang', () => {
  it('merkt bei ausgeschaltetem Wächter vor, wählt dann Rang 1 und prüft unmittelbar vor dem Start erneut', async () => {
    const w = setup()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    w.configure({ on: true, concurrency: 1 })
    await settled()
    expect(started(w.start)).toEqual([path('03')])
    const settings = w.pending[0]!.settings
    expect(settings.pullRequest?.id).toBe('03')
    expect(await settings.selection?.eligible()).toBe(true)
    w.worktrees.push(worktreeOf('03'))
    expect(await settings.selection?.eligible()).toBe(true)
    w.schedule.mockResolvedValue(planned('01'))
    expect(await settings.selection?.eligible()).toBe(false)
    w.autopilot.dispose()
  })
  it('hält das PR-Limit trotz freier globaler Plätze ein und prüft eine geänderte Richtlinie erneut', async () => {
    const w = setup()
    const plan = planned('03', '01')
    plan.ready.set(path('01'), plan.ready.get(path('03'))!)
    plan.limits = new Map([['03', 1]])
    w.schedule.mockResolvedValue(plan)
    w.configure({ on: true, concurrency: 3 })
    await settled()
    expect(started(w.start)).toEqual([path('03')])
    const check = w.pending[0]!.settings.selection!
    expect(await check.eligible()).toBe(true)
    plan.limits.set('03', 0)
    expect(await check.eligible()).toBe(false)
    w.autopilot.dispose()
  })
  it('überspringt gesperrte Tickets und startet trotz Feature-Markierung keine abgewählte Paketaufgabe', async () => {
    const w = setup()
    w.board.autopilot = true
    w.board.tickets[2]!.status = 'ready-for-human'
    w.configure({ on: true, concurrency: 3 })
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    w.autopilot.dispose()
  })
  it('ändert laufende Aufträge beim Umsortieren nicht und füllt nur freie Plätze', async () => {
    const w = setup()
    w.configure({ on: true, concurrency: 1 })
    await settled()
    w.succeed('03')
    w.schedule.mockResolvedValue(planned('01', '03'))
    w.autopilot.touch(ENV)
    await settled()
    expect(started(w.start)).toEqual([path('03')])
    w.configure({ on: true, concurrency: 2 })
    await settled()
    expect(started(w.start)).toEqual([path('03'), path('01')])
    w.autopilot.dispose()
  })
})
