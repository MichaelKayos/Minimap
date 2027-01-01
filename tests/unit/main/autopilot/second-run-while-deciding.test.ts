/**
 * Ein Lauf wartet auf eine Entscheidung, seine Session ist beendet und das Ticket steht wieder in der Auslöserspalte
 * (remote-control/543): Kein zweiter Lauf darf beginnen, weder über den Autopiloten noch über einen anderen Auslöser.
 */
import { describe, expect, it } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import { ENV, path, running, settled, started, type World } from './watcher-world'

/** Die Session des Laufs endet wie nach `claude stop`; `still`: warum sie noch weitermacht. */
async function backInReady(still?: 'deciding' | 'waking' | 'resumed'): Promise<World> {
  const w = await running()
  w.tick(60_000)
  Object.assign(w.sessions[0]!, { status: 'ended', location: 'nowhere' })
  if (still === 'resumed') w.resumed.push({ sessionId: 's-01', until: 1_000_000 })
  else if (still) w[still].push('s-01')
  await w.listed()
  await settled()
  w.board.tickets = w.board.tickets.map((one) => ({ ...one, stage: 'ready' }))
  w.refresh()
  await settled()
  return w
}

describe.each([
  ['auf eine Entscheidung wartet', 'deciding'],
  ['eben weitergeht', 'resumed'],
  ['ein Chat ist, den Minimap noch weckt', 'waking']
] as const)('Ticket, dessen Session beendet ist und %s', (_, still) => {
  it('beginnt der Autopilot nicht ein zweites Mal', async () => {
    const w = await backInReady(still)
    expect(started(w.start)).toEqual([path('01')])
  })

  it('startet auch „Erneut starten“ nicht neben ihr', async () => {
    const w = await backInReady(still)
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'working' })
    expect(started(w.start)).toEqual([path('01')])
  })

  it('hält es auch, wenn die Session nur in seinem Worktree liegt oder inzwischen anders heißt', async () => {
    const w = await backInReady(still)
    w.board.tickets = w.board.tickets.map((one) => ({ ...one, sessions: [] }))
    expect(await w.autopilot.ticketHeld(ENV, path('01'), async () => false)).toBe('held')
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'working' })
    w.board.tickets = w.board.tickets.map((one) => ({ ...one, sessions: [sid('s-01')] }))
    Object.assign(w.sessions[0]!, { id: 'neu', replaces: ['s-01'], worktree: undefined })
    expect(await w.autopilot.ticketHeld(ENV, path('01'), async () => false)).toBe('held')
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('hält es auch gegen andere Auslöser', async () => {
    const w = await backInReady(still)
    expect(await w.autopilot.ticketHeld(ENV, path('01'), async () => false)).toBe('held')
  })
})

it.each(['deciding', 'resumed', 'waking'] as const)(
  'endet das Warten, ist das Ticket wieder frei (%s)',
  async (still) => {
    const w = await backInReady(still)
    w[still].length = 0
    await w.listed()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  }
)
