// Die blockierende Frage des Agenten eines Autopilot-Laufs (agent-driven-interactions/22, Q94): Wartet die Session
// eines offenen Ticketlaufs auf ihre Entscheidungsseite, ist der Lauf angemeldet und hält an, bis der Nutzer antwortet;
// dann geht es genau einmal weiter. Echter Koordinator und Speicher, Ersatz für Sessions und Interaktionsseiten.
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotDecisions, type AutopilotQuestionSessions } from '@src/main/agent-inbox'
import { createAutopilotDecisionStore } from '@src/main/adapters/app-data/decision-store'
import { autopilotDecisionWaits } from '@src/main/ipc/plugins/inbox/decision-waits'
import type { InteractionWait } from '@src/main/ports/interaction-controller'
import type { AutopilotRunView } from '@src/shared/autopilot/runs'
import { absolutePath, type SessionId } from '@src/shared/brands'
import type { Interaction } from '@src/shared/interactions/interaction'
import { memoryAppData } from '@tests/fakes/app-data'
import { aid, sid } from '@tests/fakes/session-id'
import { createFakeDecisions } from '@tests/fakes/workflow-decisions'

const root = absolutePath('/repo')
const session = sid('session-a')
const worktree = '/repo/.worktrees/03'
const stoppedId = aid('lauf3')

type State = Awaited<ReturnType<AutopilotQuestionSessions['inspect']>>

function setup(
  runs: AutopilotRunView[] = [
    { ticket: '.scratch/f/issues/03.md', start: 500, result: 'running', sessionId: session, worktree }
  ]
) {
  const decisions = createFakeDecisions(String(root), 'frage-1')
  const store = createAutopilotDecisionStore(memoryAppData().appData, { error: vi.fn() }, 'posix')
  let state: State = { state: 'busy' }
  const sessions: AutopilotQuestionSessions = {
    lease: async (_id, work) => work(),
    takeOver: async (_id, stop) => stop(),
    isTyping: () => false,
    inspect: vi.fn(async () => state),
    resumable: async () => ({ value: true }),
    stop: vi.fn<AutopilotQuestionSessions['stop']>(async () => {
      state = { state: 'stopped', attachId: stoppedId }
      return { value: true }
    }),
    resume: vi.fn<AutopilotQuestionSessions['resume']>(async () => {
      state = { state: 'busy' }
      return { value: true }
    })
  }
  const coordinator = createAutopilotDecisions({
    runs: store,
    sessions,
    decisions: () => decisions.port,
    body: () => 'weiter'
  })
  const observe = autopilotDecisionWaits({ coordinator, runsOf: () => runs, log: { error: vi.fn() } })
  const event = (
    kind: InteractionWait['kind'],
    sessionId: SessionId = session,
    interaction: Interaction = decisions.current()
  ) => observe({ kind, caller: { environmentId: String(root), principal: 'claude', sessionId }, interaction })
  const settle = () => new Promise((done) => setTimeout(done, 0))
  const ticks = async (count = 3) => {
    for (let i = 0; i < count; i++) await coordinator.tick(root)
  }
  return {
    decisions,
    store,
    sessions,
    event,
    settle,
    ticks,
    free: () => {
      state = { state: 'free', attachId: stoppedId }
    }
  }
}

describe('Blockierende Frage des Agenten eines Autopilot-Laufs (Q94)', () => {
  it('meldet den Lauf an und hält die Session an, sobald ihr Zug endet', async () => {
    const app = setup()
    app.event('waiting')
    await app.settle()
    expect(await app.store.list(root)).toMatchObject([
      {
        sessionId: session,
        interactionId: 'frage-1',
        startedAt: 500,
        cwd: worktree,
        release: { anyAnswer: true },
        phase: 'active'
      }
    ])
    await app.ticks()
    expect(app.sessions.stop).not.toHaveBeenCalled()
    app.free()
    await app.ticks()
    expect((await app.store.list(root))[0]?.phase).toBe('waiting')
    expect(app.sessions.stop).toHaveBeenCalledOnce()
    expect(app.sessions.resume).not.toHaveBeenCalled()
  })

  it('meldet ohne offenen Autopilot-Lauf der Session nichts an', async () => {
    const other = setup([{ ticket: 't', start: 1, result: 'running', sessionId: sid('session-b'), worktree }])
    other.event('waiting')
    const ended = setup([{ ticket: 't', start: 1, end: 2, result: 'in-review', sessionId: session, worktree }])
    ended.event('waiting')
    await other.settle()
    expect(await other.store.list(root)).toEqual([])
    expect(await ended.store.list(root)).toEqual([])
  })

  it('meldet keine Informationsseite und keinen Bericht an', async () => {
    const app = setup()
    app.event('waiting', session, { ...app.decisions.current(), mode: 'informational' })
    app.event('waiting', session, { ...app.decisions.current(), purpose: 'report' })
    await app.settle()
    expect(await app.store.list(root)).toEqual([])
  })

  it('setzt nach der Antwort genau einmal fort, auch bei eigenem Text', async () => {
    const app = setup()
    app.event('waiting')
    await app.settle()
    app.free()
    await app.ticks()
    app.decisions.custom('Nimm die zweite Variante')
    await app.ticks(5)
    expect((await app.store.list(root))[0]?.phase).toBe('resumed')
    expect(app.sessions.resume).toHaveBeenCalledOnce()
  })

  it('meldet eine zweite Frage desselben Laufs eigens an', async () => {
    const app = setup()
    app.event('waiting')
    app.event('waiting', session, { ...app.decisions.current(), id: 'frage-2' as Interaction['id'] })
    await app.settle()
    expect((await app.store.list(root)).map((run) => run.interactionId)).toEqual(['frage-1', 'frage-2'])
  })

  it('meldet nach dem Fortsetzen eine zweite Frage an, auch solange der Lauf noch auf die erste wartet', async () => {
    const app = setup([{ ticket: 't', start: 500, result: 'deciding', sessionId: session, worktree }])
    app.event('waiting', session, { ...app.decisions.current(), id: 'frage-2' as Interaction['id'] })
    await app.settle()
    expect(await app.store.list(root)).toMatchObject([{ interactionId: 'frage-2', startedAt: 500 }])
  })

  it('meldet dieselbe Session auf derselben Seite kein zweites Mal an', async () => {
    const app = setup()
    app.event('waiting')
    await app.settle()
    app.event('waiting')
    await app.settle()
    expect(await app.store.list(root)).toHaveLength(1)
    app.free()
    await app.ticks()
    app.decisions.answer('yes')
    await app.ticks()
    app.event('waiting')
    await app.settle()
    await app.ticks()
    expect(await app.store.list(root)).toMatchObject([{ phase: 'resumed' }])
    expect(app.sessions.resume).toHaveBeenCalledOnce()
  })

  it('hält nicht an und setzt nicht fort, wenn der Agent die Antwort im offenen Warten selbst bekam', async () => {
    const app = setup()
    app.event('waiting')
    await app.settle()
    app.decisions.answer('yes')
    app.event('answered')
    await app.settle()
    expect((await app.store.list(root))[0]).toMatchObject({ phase: 'delivered', released: { eventId: 'e1' } })
    app.free()
    await app.ticks()
    expect(app.sessions.stop).not.toHaveBeenCalled()
    expect(app.sessions.resume).not.toHaveBeenCalled()
  })
})
