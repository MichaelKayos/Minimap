// Der Normalfall einer Autopilot-Session (agent-inbox/13): Das Fenster zeigt sie, `claude attach` läuft im Terminal der
// App. Echt sind die Terminals mit ihrem Zugang und die Verdrahtung der Inbox (`appAutopilotQuestions`,
// `appAutopilotDecisions`) mit ihren Speichern; nachgebaut PTY, `claude` und das Lesemodell.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAutopilotDecisionStore } from '@src/main/adapters/app-data/decision-store'
import { createAutopilotQuestionStore } from '@src/main/adapters/app-data/question-store'
import { appAutopilotDecisions, appAutopilotQuestions } from '@src/main/ipc/plugins/inbox/autopilot'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { AgentSessions, BackgroundTurnControl } from '@src/main/ports/agent-provider'
import { testTerminals as createTerminals } from '@tests/fakes/terminal-registry'
import { QUIET_MS } from '@src/main/terminal/typed-input'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import { track, type ListedNow } from '@src/shared/sessions/listed-activity'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { aid } from '@tests/fakes/session-id'
import { createFakeDecisions } from '@tests/fakes/workflow-decisions'
import {
  actor,
  question,
  questionId,
  receiptId,
  root,
  sessionId,
  snapshot,
  threadId,
  ticket
} from '../../../agent-inbox/autopilot-questions.testutil'

const cwd = root
const attachId = aid('frage13')
const next = aid('frage13b')
const TICK = 1_500
const reply: InboxMessage = {
  ...question,
  id: receiptId,
  from: 'human:owner',
  to: [actor],
  kind: 'response',
  questionAction: 'answer',
  replyTo: questionId,
  expectsResponse: false,
  body: 'Ja.'
}

type Listed = ListedNow | undefined
/** Ein Eintrag der Liste durch die echte Aktivitätserkennung, die Session steht schon länger so. */
const seen = (fields: object, id = attachId): Listed => {
  const entry = { sessionId, attachId: id, kind: 'background', pid: 7, ...fields }
  return track(entry, track(entry, undefined, 0), 60_000)
}
const working = (id = attachId) => seen({ status: 'busy', state: 'working' }, id)

/** Wie das echte Claude einen Zug beendet und was nach `claude stop` in der Liste bleibt (agent-inbox/62). */
const SHAPES = [
  { ends: 'done', rests: { status: 'idle', state: 'done' }, stopped: { state: 'done' } },
  { ends: 'blocked', rests: { status: 'idle', state: 'blocked' }, stopped: { state: 'stopped' } }
] as const

async function setup({ rests, stopped }: (typeof SHAPES)[number], entryAfterStop: object = stopped) {
  /** Was in welcher Reihenfolge geschah. */
  const order: string[] = []
  const scopes = createConnectionScopes(vi.fn())
  const pty = fakePtyPort({
    onKill: (one) => {
      order.push('trennen')
      one.exit()
    }
  })
  const terminals = createTerminals({
    attachSession: () => ({ file: 'claude', args: [], env: {}, startMarker: null }),
    pty: pty.port,
    log: { info: vi.fn() },
    scopeOf: scopes.scopeOf
  })
  const page = fakePage(1)
  const attach = () =>
    terminals.attachSession(sessionId, { cols: 80, rows: 24 }, page, {
      lookUp: async () => attachId,
      check: async () => ({ id: sessionId, attachId, cwd })
    })
  const session = { listed: seen(rests) }
  const background: BackgroundTurnControl = {
    resumable: vi.fn(async () => ({ value: true as const })),
    stop: vi.fn(async () => {
      // Nie neben einem `claude attach` anhalten: Es weckte die Session wieder.
      expect(terminals.hasTerminalWork(sessionId)).toBe(false)
      order.push('anhalten')
      session.listed = undefined
      return { value: true as const }
    }),
    resume: vi.fn<BackgroundTurnControl['resume']>(async (_id, _job, _cwd, _body, stillStopped) => {
      if (!(await stillStopped())) return { reason: 'failed' }
      expect(terminals.hasTerminalWork(sessionId)).toBe(false)
      order.push('fortsetzen')
      session.listed = working(next)
      return { value: { attachId: next, copy: false } }
    })
  }
  const sessions = {
    sessionRegister: { commands: { permits: () => true } },
    cwdInEnvironment: async () => cwd,
    inRemovedWorktree: () => false,
    continuationOf: async () => undefined,
    listedAfresh: async () => session.listed,
    whereabouts: async () => ({ running: !!session.listed, stoppedAttachId: attachId }),
    sessionIdOfAttachId: async () => sessionId,
    sessionHistory: async () => ({ value: [] }),
    pushNow: async () => void order.push('melden'),
    forgetLocation: vi.fn(),
    schedulePush: vi.fn()
  }
  const shared = {
    accountStop: () => undefined,
    files: { folderAt: async () => true },
    platform: 'linux',
    terminals,
    sessions: () => sessions,
    providerSessions: {
      backgroundTurns: background,
      listAgents: async () => ({ ok: true, value: [{ sessionId, attachId, kind: 'background', ...entryAfterStop }] })
    } as unknown as AgentSessions
  } as unknown as Omit<Parameters<typeof appAutopilotQuestions>[0], 'runs' | 'inbox'>
  const { appData } = memoryAppData()
  const log = { error: vi.fn() }
  expect(await attach()).toEqual({ ok: true, attached: true })
  return {
    order,
    session,
    background,
    shared,
    pty,
    questions: createAutopilotQuestionStore(appData, log, 'posix'),
    decisions: createAutopilotDecisionStore(appData, log, 'posix'),
    attached: () => terminals.isAttached(sessionId),
    type: (data: string) => terminals.write({ kind: 'session', sessionId }, data, page)
  }
}
type World = Awaited<ReturnType<typeof setup>>
const later = (ms = TICK) => vi.advanceTimersByTimeAsync(ms)

/** Eine gestellte Rückfrage; `answer` beantwortet sie. */
async function asked(world: World) {
  let current = snapshot([question], 1)
  let receive: (snapshot: InboxSnapshot) => void = () => undefined
  const inbox = {
    subscribe: (_root: unknown, listener: typeof receive) => {
      receive = listener
      return { read: async () => current, dispose: () => undefined }
    }
  } as unknown as Parameters<typeof appAutopilotQuestions>[0]['inbox']
  const service = appAutopilotQuestions({ ...world.shared, runs: world.questions, inbox })!
  const run = { ticket, startedAt: 1, checkout: null, cwd, sessionId, line: 1, actor, threadId, questionId }
  await world.questions.register(root, run)
  owned.push(service.follow(root))
  await later()
  return {
    phase: async () => (await world.questions.list(root))[0]?.phase,
    async answer() {
      const published = await service.answer(root, current, question, { id: receiptId, body: 'Ja.' }, async () => ({
        ok: true,
        id: receiptId
      }))
      expect(published).toMatchObject({ ok: true })
      current = snapshot([question, reply], 2)
      receive(current)
    }
  }
}

const owned: { dispose(): unknown }[] = []
beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  for (const one of owned.splice(0)) one.dispose()
  vi.useRealTimers()
})

describe.each(SHAPES)('Rückfrage, Zug endet als $ends: Ein Fenster zeigt das Terminal', (shape) => {
  it('lässt es bis zur Antwort stehen, trennt es dann, hält an und sendet genau einmal', async () => {
    const world = await setup(shape)
    const run = await asked(world)
    await later(10 * TICK)
    expect(world.attached()).toBe(true)
    expect(await run.phase()).toBe('active')
    expect(world.order).toEqual([])
    await run.answer()
    await later(6 * TICK)
    expect(world.order).toEqual(['melden', 'trennen', 'anhalten', 'fortsetzen'])
    expect(await run.phase()).toBe('resumed')
    expect(world.background.resume).toHaveBeenCalledExactlyOnceWith(
      sessionId,
      attachId,
      cwd,
      'Ja.',
      expect.any(Function)
    )
  })

  it('hält die Session nicht an, solange ihr Konto im Projekt aus ist, und sendet danach (mehrere-konten/22)', async () => {
    const world = await setup(shape)
    let off = true
    world.shared.accountStop = () => (off ? 'account-off' : undefined)
    const run = await asked(world)
    await run.answer()
    // Länger als die Minute, nach der ein Lauf sonst aufgibt.
    await later(100_000)
    expect(world.attached()).toBe(true)
    expect(world.order).toEqual([])
    expect(await run.phase()).toBe('active')
    off = false
    await later(6 * TICK)
    expect(world.order).toEqual(['melden', 'trennen', 'anhalten', 'fortsetzen'])
  })

  it('trennt nicht unter einem Entwurf; schickt ihn der Nutzer ab, läuft erst sein Zug', async () => {
    const world = await setup(shape)
    const run = await asked(world)
    world.type('Moment, erst')
    await run.answer()
    // Länger als die Minute, nach der ein Lauf sonst aufgibt.
    await later(100_000)
    expect(world.attached()).toBe(true)
    expect(await run.phase()).toBe('active')
    world.type(' die Tests\r')
    world.session.listed = working()
    await later(QUIET_MS + 2 * TICK)
    expect(world.order).toEqual([])
    world.session.listed = seen(shape.rests)
    await later(6 * TICK)
    expect(world.order).toEqual(['melden', 'trennen', 'anhalten', 'fortsetzen'])
    expect(await run.phase()).toBe('resumed')
  })
})

describe.each(SHAPES)('Entscheidungsseite, Zug endet als $ends: Ein Fenster zeigt das Terminal', (shape) => {
  it('lässt es bis zur Freigabe stehen und setzt danach genau einmal fort', async () => {
    const world = await setup(shape)
    const book = createFakeDecisions(String(root), 'release-1')
    const service = appAutopilotDecisions({
      ...world.shared,
      decisionRuns: world.decisions,
      decisions: () => book.port
    })!
    await service.wait(root, {
      ticket,
      startedAt: 1,
      checkout: null,
      cwd,
      sessionId,
      actor,
      interactionId: 'release-1',
      release: { field: 'optionId', values: ['yes'] }
    })
    owned.push(service.follow(root))
    await later(10 * TICK)
    expect(world.order).toEqual([])
    book.answer('yes')
    await later(6 * TICK)
    expect(world.order).toEqual(['melden', 'trennen', 'anhalten', 'fortsetzen'])
    expect((await world.decisions.list(root))[0]?.phase).toBe('resumed')
    expect(world.background.resume).toHaveBeenCalledOnce()
  })
})

describe('Was nicht als beendeter Zug oder als gestoppt gilt (agent-inbox/62)', () => {
  it.each([
    ['eine offene Erlaubnis', { status: 'waiting', state: 'blocked', waitingFor: 'permission prompt' }],
    ['ein laufender Zug', { status: 'busy', state: 'blocked' }]
  ])('%s: Die Session bleibt unberührt', async (_what, fields) => {
    const world = await setup(SHAPES[1])
    const run = await asked(world)
    world.session.listed = seen(fields)
    await run.answer()
    await later(100_000)
    expect(world.order).toEqual([])
    expect(world.attached()).toBe(true)
    expect(await run.phase()).toBe('active')
  })

  it('blocked ohne Prozess: hält nicht an, der beantwortete Lauf endet nach drei Minuten mit dem Grund', async () => {
    const world = await setup(SHAPES[1])
    const run = await asked(world)
    world.session.listed = seen({ state: 'blocked', pid: undefined })
    await run.answer()
    await later(100_000)
    expect(await run.phase()).toBe('active')
    await later(100_000)
    expect(world.order).toEqual([])
    expect((await world.questions.list(root))[0]).toMatchObject({ phase: 'uncertain', failure: 'session-unreachable' })
  })

  it('blocked ohne Prozess: startet Claude sie nach 80 s neu, geht die Antwort hinaus', async () => {
    const world = await setup(SHAPES[1])
    const run = await asked(world)
    world.session.listed = seen({ state: 'blocked', pid: undefined })
    await run.answer()
    await later(80_000)
    world.session.listed = seen(SHAPES[1].rests)
    await later(10 * TICK)
    expect(await run.phase()).toBe('resumed')
  })

  it('ohne einen Zug (kein Transkript): nicht angehalten, der Lauf nennt den Grund', async () => {
    const world = await setup(SHAPES[1])
    const run = await asked(world)
    Object.assign(world.shared.sessions(), {
      cwdInEnvironment: async () => undefined,
      sessionHistory: async () => ({ reason: 'missing' })
    })
    await run.answer()
    await later(200_000)
    expect(world.order).toEqual([])
    expect((await world.questions.list(root))[0]).toMatchObject({ phase: 'uncertain', failure: 'session-empty' })
  })

  it.each([
    ['done mit Prozess', { state: 'done', pid: 7 }],
    ['done mit Status', { state: 'done', status: 'idle' }],
    ['working ohne Prozess', { state: 'working' }]
  ])('%s: kein bestätigter Stopp, nichts wird gesendet', async (_what, entry) => {
    const world = await setup(SHAPES[0], entry)
    const run = await asked(world)
    await run.answer()
    await later(20 * TICK)
    expect(world.background.stop).toHaveBeenCalledOnce()
    expect(world.background.resume).not.toHaveBeenCalled()
  })
})
