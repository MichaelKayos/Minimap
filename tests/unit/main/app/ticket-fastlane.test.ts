/** Der echte Ticket-Autopilot an der echten Fastlane (workflows/89): von der Marke des Features bis zum Wecken. */
import { describe, expect, it, vi } from 'vitest'
import type { HaltSessions } from '@src/main/ports/halt-sessions'
import { sid } from '@tests/fakes/session-id'
import { feature, session } from '../../builders'
import { ENV, path, runsOf, settled, started, ticket, world, worktreeOf } from '../autopilot/watcher-world'
import { rechner } from '../workflows/fastlane/fastlane-harness'

const FAST = '.scratch/g/issues/01-t.md'
const fastTicket = (stage = 'ready') =>
  ({ ...ticket('01'), path: FAST, feature: 'g', stage }) as ReturnType<typeof ticket>

/** Ticket `f/01` arbeitet auf dem einzigen Platz; das Feature `g` trägt die Fastlane und hat noch kein Ticket. */
async function office() {
  const w = world()
  const { boardOf } = w.deps
  w.deps.boardOf = async (...args) => {
    const board = await boardOf(...args)
    const fast = feature({ id: 'g', path: '.scratch/g', title: 'g', autopilot: true })
    return { ...board, features: [...board.features, fast] }
  }
  const show = (id: string, status: 'ended' | 'running') =>
    Object.assign(w.sessions.find((one) => one.id === id) ?? {}, {
      status,
      location: status === 'ended' ? 'nowhere' : 'background'
    })
  const sessions = {
    look: vi.fn<HaltSessions['look']>(async (_root, id) =>
      w.sessions.find((one) => one.id === id)?.status === 'ended' ? 'ended' : 'running'
    ),
    end: vi.fn<HaltSessions['end']>(async (id) => {
      show(id, 'ended')
      return 'ended'
    }),
    wake: vi.fn<HaltSessions['wake']>(async ({ sessionId }) => {
      show(sessionId, 'running')
      return 'woken'
    })
  }
  const lanes = rechner()
  const here = lanes.place(
    'hier',
    undefined,
    w.autopilot.ticketLane(ENV, sessions, () => true)
  )
  here.state.features.set('.scratch/f', false)
  here.state.features.set('.scratch/g', true)
  w.board.tickets = [ticket('01')]
  w.configure({ on: true, concurrency: 1 })
  w.open()
  await settled()
  w.succeed('01')
  w.tick(1)
  await settled()
  return { w, sessions, here, tick: lanes.tick }
}

describe('Ein Ticket kommt auf die Fastlane', () => {
  it('startet trotz belegtem Platz, hält das andere an und gibt es danach wieder frei', async () => {
    const { w, sessions, here, tick } = await office()
    expect(started(w.start)).toEqual([path('01')])
    w.board.tickets = [...w.board.tickets, ticket('02'), fastTicket()]
    w.refresh()
    await settled()
    await settled()
    expect(started(w.start)).toEqual([path('01'), FAST])
    expect(sessions.end).toHaveBeenCalledWith(sid('s-01'))
    expect(w.autopilot.stateOf(ENV)).toMatchObject({ stuck: [] })

    w.board.tickets = w.board.tickets.map((one) =>
      one.path === FAST ? { ...fastTicket('build'), sessions: [sid('g')] } : one
    )
    w.worktrees.push({ ...worktreeOf('01'), path: '/wt/g-01', owner: { kind: 'ticket', feature: 'g', number: '01' } })
    w.sessions.push(
      session({ id: 'g', status: 'running', location: 'background', worktree: '/wt/g-01', automatic: true })
    )
    w.pending[0]!.finish({ sessionId: sid('g'), worktree: '/wt/g-01' })
    w.tick(60_000)
    w.refresh()
    await settled()
    expect(sessions.wake).not.toHaveBeenCalled()

    // Es kommt in die Prüfspalte: Das Feature ist fertig.
    w.board.tickets = w.board.tickets.map((one) => (one.path === FAST ? fastTicket('verify') : one))
    w.tick(1)
    w.refresh()
    here.state.features.set('.scratch/g', false)
    await tick(here)
    await settled()
    expect(sessions.wake).toHaveBeenCalledTimes(1)
    expect(runsOf(w)).toMatchObject([{ ticket: path('01') }, { ticket: FAST, result: 'in-review' }])
    // Das zweite Ticket wartet auf den Platz des geweckten.
    expect(started(w.start)).toEqual([path('01'), FAST])
  })

  it('weckt das andere, sobald die Marke fällt', async () => {
    const { w, sessions, here, tick } = await office()
    w.board.tickets = [...w.board.tickets, fastTicket()]
    w.refresh()
    await settled()
    await settled()
    expect(runsOf(w)).toMatchObject([{ ticket: path('01'), halt: { phase: 'halted' } }])
    here.state.features.set('.scratch/g', false)
    await tick(here)
    await settled()
    expect(sessions.wake).toHaveBeenCalledTimes(1)
    expect(started(w.start)).toEqual([path('01'), FAST])
  })
})
