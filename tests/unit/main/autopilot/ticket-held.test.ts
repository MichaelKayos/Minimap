import { describe, expect, it } from 'vitest'
import { ADOPT_MS } from '@src/shared/autopilot/slots'
import { SETTLE_MS, type FailedStart } from '@src/shared/autopilot/watch'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'
import { ENV, path, ticket, world, worktreeOf } from './watcher-world'

/** Ob eine Session das Ticket hält (`Autopilot.ticketHeld`), für den Anspruch der Workflow-Auslöser (workflows/28). */

const one = path('01')
const START = 1_000

function setup(fields: Parameters<typeof ticket>[1] = {}) {
  const w = world()
  w.board.tickets = [ticket('01', fields)]
  const claude = { missing: false }
  const held = () => w.autopilot.ticketHeld(ENV, one, async () => claude.missing)
  const run = (end?: number) =>
    w.deps.runs.update(ENV, () => [{ ticket: one, sessionId: sid('s-1'), start: START, result: 'running', end }])
  const fail = (failed: Partial<FailedStart>) =>
    w.deps.store.saveMemory(ENV, {
      streak: 1,
      failures: [{ ticket: one, reason: 'start-failed', at: START, ...failed }]
    })
  return { w, held, run, fail, claude }
}

describe('ticketHeld', () => {
  it('gibt ein Ticket ohne Session, Lauf und Worktree frei, auch bei unbekanntem Status', async () => {
    const { w, held } = setup()
    w.known.sessions = false
    expect(await held()).toBe('free')
  })

  it('hält ein Ticket mit lebender verknüpfter Session, bis ihr Ende bestätigt ist', async () => {
    const { w, held } = setup({ sessions: [sid('s-1')] })
    w.sessions.push(session({ id: 's-1', status: 'running', location: 'background' }))
    expect(await held()).toBe('held')
    w.sessions[0] = session({ id: 's-1', status: 'ended', location: 'nowhere' })
    expect(await held()).toBe('free')
  })

  it('kennt den Halter nicht, solange der Status der Sessions nicht bekannt ist', async () => {
    const { w, held } = setup({ sessions: [sid('s-1')] })
    w.known.sessions = false
    expect(await held()).toBe('unknown')
  })

  it('erkennt das Ticket in anderer Schreibung des Pfads', async () => {
    const { w } = setup({ sessions: [sid('s-1')] })
    w.sessions.push(session({ id: 's-1', status: 'running', location: 'background' }))
    expect(await w.autopilot.ticketHeld(ENV, `./${one.replaceAll('/', '\\')}`, async () => false)).toBe('held')
  })

  it('zählt ohne Claude auf dem Rechner nur die Chats der App', async () => {
    const { w, held, run, claude } = setup()
    w.worktrees.push(worktreeOf('01'))
    w.known.sessions = false
    expect(await held()).toBe('unknown')
    claude.missing = true
    expect(await held()).toBe('free')
    // Ein alter offener Lauf im Verlauf sperrt nur, bis seine Session gelistet sein müsste.
    run()
    w.tick(SETTLE_MS)
    expect(await held()).toBe('free')
    w.chats.push(session({ id: 'chat', status: 'running', location: 'app', worktree: '/wt/f-01' }))
    expect(await held()).toBe('held')
    w.known.chats = false
    expect(await held()).toBe('unknown')
  })

  it('hält ein Ticket mit der unbekannten Session eines Kollegen auch ohne Claude', async () => {
    const { w, held, claude } = setup({ sessions: [sid('fremd')] })
    w.known.sessions = false
    claude.missing = true
    expect(await held()).toBe('held')
  })

  it('hält das Ticket eines offenen Laufs, dessen Session noch nicht gelistet ist, aber nicht ewig', async () => {
    const { w, held, run } = setup()
    run()
    expect(await held()).toBe('held')
    w.tick(SETTLE_MS)
    expect(await held()).toBe('free')
    w.sessions.push(session({ id: 's-1', status: 'free', location: 'background' }))
    expect(await held()).toBe('held')
  })

  it('gibt das Ticket nach dem Ende des Laufs frei', async () => {
    const { held, run } = setup()
    run(START + 1)
    expect(await held()).toBe('free')
  })

  it('hält das Ticket nach einem Fehlstart nur, solange seine Session laufen kann', async () => {
    const { w, held, fail } = setup()
    fail({})
    expect(await held()).toBe('free')
    fail({ launched: true, worktree: '/wt/f-01' })
    expect(await held()).toBe('held')
    w.tick(ADOPT_MS)
    expect(await held()).toBe('free')
    fail({ reason: 'link-failed', sessionId: sid('s-1') })
    w.sessions.push(session({ id: 's-1', status: 'running', location: 'background' }))
    expect(await held()).toBe('held')
  })

  it('hält das Ticket, in dessen Worktree eine Session lebt', async () => {
    const { w, held } = setup()
    w.worktrees.push(worktreeOf('01'))
    expect(await held()).toBe('free')
    w.sessions.push(session({ id: 's-9', status: 'free', location: 'background', worktree: '/wt/f-02' }))
    expect(await held()).toBe('free')
    w.sessions.push(session({ id: 's-8', status: 'free', location: 'background', worktree: '/wt/f-01' }))
    expect(await held()).toBe('held')
  })
})
