/**
 * Die Welt des Wächters mit einer gestellten Fastlane (workflows/89): Der Test sagt, welche Tickets ruhen und welche zuerst
 * dran sind; `look`, `end` und `wake` ändern die Session in der Liste wie der echte Weg.
 */
import { vi } from 'vitest'
import type { HaltSessions } from '@src/main/ports/halt-sessions'
import type { AppData } from '@src/main/ports/app-data'
import type { LaneForTickets } from '@src/main/ports/ticket-lane'
import { ENV, path, runsOf, settled, ticket, world, type World } from './watcher-world'

type Turn = ReturnType<LaneForTickets['turnOf']>
export const MINUTE = 60_000

/** Setzt sich als Fastlane an den Ordner `ENV`. */
export function join(w: World) {
  const state = { usable: true, rest: false as boolean | undefined, turns: new Map<string, Turn>() }
  const find = (id: string) => w.sessions.find((one) => one.id === id)
  const show = (id: string, status: 'ended' | 'running') =>
    Object.assign(find(id) ?? {}, { status, location: status === 'ended' ? 'nowhere' : 'background' })
  const sessions = {
    look: vi.fn<HaltSessions['look']>(async (_root, id) => (find(id)?.status === 'ended' ? 'ended' : 'running')),
    end: vi.fn<HaltSessions['end']>(async (id) => {
      show(id, 'ended')
      return 'ended'
    }),
    wake: vi.fn<HaltSessions['wake']>(async ({ sessionId, begin }) => {
      if (!begin()) return 'later'
      show(sessionId, 'running')
      return 'woken'
    })
  }
  const changed = vi.fn()
  const lane = w.autopilot.ticketLane(ENV, sessions, () => state.usable)
  lane.join({
    turnOf: (entry) => state.turns.get(entry.ticket) ?? 'free',
    rests: () => state.rest,
    changed
  })
  return {
    state,
    sessions,
    changed,
    lane,
    /** Die Fastlane beginnt oder endet; der Wächter liest neu. */
    async rest(value: boolean | undefined) {
      state.rest = value
      lane.touch()
      await settled()
    }
  }
}

/** Ticket `01` arbeitet, und die Fastlane eines anderen hält es an. */
export async function halted(appData?: AppData) {
  const w = world(appData)
  w.board.tickets = [ticket('01')]
  w.configure({ on: true, concurrency: 1 })
  w.open()
  await settled()
  w.succeed('01')
  await settled()
  const lane = join(w)
  // Eine Lesung im selben Augenblick wie der Start sähe den Lauf noch nicht.
  w.tick(1)
  await lane.rest(true)
  return { w, ...lane }
}

/** Die App startet neu: dieselben App-Daten, Tickets, Worktrees und Sessions; `edit` stellt den gespeicherten Lauf. */
export async function restarted(before: World, phase?: 'ending' | 'halted' | 'waking') {
  before.close()
  if (phase)
    before.deps.runs.update(ENV, (runs) => runs.map((run) => ({ ...run, halt: { phase, at: before.deps.now() } })))
  const w = world(before.appData)
  w.tick(before.deps.now() - w.deps.now())
  w.board.tickets = before.board.tickets
  w.sessions.push(...before.sessions)
  w.worktrees.push(...before.worktrees)
  return { w, ...join(w) }
}

export const runOf = (w: World, number = '01') => runsOf(w).findLast((run) => run.ticket === path(number))
