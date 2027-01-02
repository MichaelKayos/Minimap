// Die Inbox stellt die Rückfrage eines Autopilot-Laufs (agent-inbox/13): Absender, Bezug und fester Schlüssel, erst
// veröffentlicht, dann angemeldet; wiederholbar nach einem Abbruch, und `unavailable`, wo es keine Inbox gibt.
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotQuestionStore } from '@src/main/adapters/app-data/question-store'
import { autopilotAsks } from '@src/main/ipc/plugins/inbox/autopilot-asks'
import { takeOverFromTerminal } from '@src/main/ipc/plugins/inbox/take-over'
import type { AutopilotQuestionAsk } from '@src/main/ports/autopilot-questions'
import { absolutePath } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const sessionId = sid('00000000-0000-4000-8000-000000000001')
const ask: AutopilotQuestionAsk = {
  ticket: '.scratch/f/issues/01.md',
  title: 'T01',
  startedAt: 100,
  sessionId,
  cwd: absolutePath('/wt/f-01'),
  line: 1,
  text: 'CSV oder JSON?'
}

type Parts = Parameters<typeof autopilotAsks>[0]
type Publish = Parts['coordinator']['publish']
type Receipt = Awaited<ReturnType<Publish>>

function setup(answers: Receipt[] = [], inboxRoot = root) {
  const receipt = { threadId: 'chat', messageId: 'frage' } as Receipt
  const publish = vi.fn<Publish>(async () => answers.shift() ?? receipt)
  const resolve = vi.fn(async () => ({ value: { id: 'inbox', root: inboxRoot } }))
  const runs = createAutopilotQuestionStore(memoryAppData().appData, { error: vi.fn() }, 'posix')
  const log = { error: vi.fn() }
  const parts: Parts = {
    coordinator: { resolve, publish } as unknown as Parts['coordinator'],
    runs,
    platform: 'posix',
    log,
    wait: async () => undefined
  }
  return { ask: autopilotAsks(parts), parts, publish, runs, log }
}

describe('Rückfrage eines Laufs veröffentlichen (agent-inbox/13)', () => {
  it('schreibt sie vom Autopiloten an den Nutzer, mit Ticket und festem Schlüssel, und meldet den Lauf an', async () => {
    const world = setup()
    expect(await world.ask(root, ask)).toBe('asked')
    expect(world.publish.mock.calls[0]![1]).toMatchObject({
      actor: 'agent:minimap-autopilot',
      to: ['human:owner'],
      kind: 'question',
      title: 'T01',
      body: 'CSV oder JSON?',
      references: [{ kind: 'ticket', path: ask.ticket }],
      idempotencyKey: `autopilot-question:${sessionId}:100:1`
    })
    expect(await world.runs.list(root)).toEqual([
      expect.objectContaining({ sessionId, cwd: ask.cwd, line: 1, questionId: 'frage', phase: 'active' })
    ])
    expect(await world.ask(root, ask)).toBe('asked')
    expect(world.publish).toHaveBeenCalledOnce()
  })

  it('nimmt nach einem Abbruch vor der Anmeldung denselben Schlüssel', async () => {
    const world = setup()
    const broken = { ...world.parts, runs: { ...world.runs, register: async () => 'unavailable' as const } }
    expect(await autopilotAsks(broken)(root, ask)).toBe('later')
    expect(await world.ask(root, ask)).toBe('asked')
    const keys = new Set(world.publish.mock.calls.map(([, command]) => command.idempotencyKey))
    expect(keys.size).toBe(1)
    expect(await world.runs.list(root)).toHaveLength(1)
  })

  it('versucht es bei gesperrtem Stamm noch einmal, bei einer endgültigen Absage nicht', async () => {
    const busy = setup([{ reason: 'busy' }, { reason: 'unavailable' }])
    expect(await busy.ask(root, ask)).toBe('asked')
    expect(busy.publish).toHaveBeenCalledTimes(3)
    // Bleibt er gesperrt, ist es nur gerade nicht möglich: Die nächste Lesung fragt mit demselben Schlüssel.
    const held = setup([{ reason: 'busy' }, { reason: 'unavailable' }, { reason: 'busy' }])
    expect(await held.ask(root, ask)).toBe('later')
    expect(await held.ask(root, ask)).toBe('asked')
    expect(new Set(held.publish.mock.calls.map(([, command]) => command.idempotencyKey)).size).toBe(1)
    const refused = setup([{ reason: 'conflict' }])
    expect(await refused.ask(root, ask)).toBe('unavailable')
    expect(refused.publish).toHaveBeenCalledOnce()
  })

  it('fragt nicht, wenn die Inbox zu einem anderen Ordner gehört, und wirft nie', async () => {
    const elsewhere = setup([], absolutePath('/haupt'))
    expect(await elsewhere.ask(root, ask)).toBe('unavailable')
    expect(elsewhere.publish).not.toHaveBeenCalled()
    const failing = setup()
    failing.publish.mockRejectedValue(new Error('weg'))
    expect(await failing.ask(root, ask)).toBe('later')
    expect(await failing.ask(root, ask)).toBe('later')
    expect(failing.log.error).toHaveBeenCalledOnce()
  })
})

describe('Terminal der App vor dem Fortsetzen trennen (agent-inbox/13)', () => {
  function terminals(failure?: { kind: 'busy'; message: string }) {
    const order: string[] = []
    const isTyping = vi.fn(() => false)
    const sessions = {
      sessionRegister: { commands: { permits: () => true } },
      forgetLocation: vi.fn(),
      schedulePush: vi.fn(),
      pushNow: vi.fn(async () => void order.push('melden'))
    }
    const stopSession = vi.fn(async (_id: unknown, stop: () => Promise<{ ok: boolean }>) => stop())
    const closeTerminal = vi.fn(async () => {
      order.push('trennen')
      return failure
    })
    const takeOver = takeOverFromTerminal({
      terminals: { stopSession, closeTerminal, isTyping } as unknown as Parameters<
        typeof takeOverFromTerminal
      >[0]['terminals'],
      sessions: () => sessions
    })
    return { takeOver, order, sessions, isTyping, closeTerminal }
  }

  it('trennt erst und hält dann an', async () => {
    const world = terminals()
    expect(await world.takeOver(sessionId, async () => world.order.push('anhalten') > 0)).toBe(true)
    expect(world.order).toEqual(['melden', 'trennen', 'anhalten'])
    expect(world.sessions.forgetLocation).toHaveBeenCalledWith(sessionId)
  })

  it('trennt nicht, wenn der Nutzer kurz davor zu tippen beginnt', async () => {
    const world = terminals()
    world.sessions.pushNow.mockImplementation(async () => void world.isTyping.mockReturnValue(true))
    const stop = vi.fn(async () => true)
    expect(await world.takeOver(sessionId, stop)).toBe(false)
    expect(world.closeTerminal).not.toHaveBeenCalled()
    expect(stop).not.toHaveBeenCalled()
  })

  it('hält nichts an, wenn das Terminal sich nicht trennen lässt, und meldet einen gescheiterten Stopp', async () => {
    const stop = vi.fn(async () => true)
    expect(await terminals({ kind: 'busy', message: 'x' }).takeOver(sessionId, stop)).toBe(false)
    expect(stop).not.toHaveBeenCalled()
    expect(await terminals().takeOver(sessionId, async () => false)).toBe(false)
  })
})
