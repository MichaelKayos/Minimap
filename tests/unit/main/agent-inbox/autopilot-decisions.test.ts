// Ein Ticketlauf des Autopiloten wartet auf eine benannte Entscheidung (agent-driven-interactions/22, Q47): mit dem
// lokalen Fake der Interaktionsseiten, dem echten Speicher über App-Daten im Speicher und einer Ersatz-Session-Steuerung,
// ohne echte Hintergrundaufträge.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { unsentDecisions } from '@src/main/autopilot'
import { createAutopilotDecisions, type AutopilotQuestionSessions } from '@src/main/agent-inbox'
import type { AutopilotDecisionRequest, AutopilotDecisionRun } from '@src/main/ports/autopilot-decisions'
import type { WorkflowDecisions } from '@src/main/ports/workflow-decisions'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { attachIdFrom, type AttachId } from '@src/shared/claude/claude-cli'
import { createAutopilotDecisionStore } from '@src/main/adapters/app-data/decision-store'
import { APP_FILES } from '@src/main/ports/app-data'
import { folderKey } from '@src/shared/path-containment'
import { asObject } from '@src/shared/util/as-object'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'
import { createFakeDecisions, type FakeDecisions } from '@tests/fakes/workflow-decisions'

const root = absolutePath('/repo')
const first = sid('00000000-0000-4000-8000-000000000001')
const second = sid('00000000-0000-4000-8000-000000000002')
const bystander = sid('00000000-0000-4000-8000-000000000003')

function attach(text: string): AttachId {
  const id = attachIdFrom(text)
  if (!id) throw new Error('Ungültige Testdaten')
  return id
}

function requestOf(sessionId: SessionId, interactionId: string): AutopilotDecisionRequest {
  return {
    ticket: '.scratch/feature/issues/0' + interactionId.slice(-1) + '.md',
    startedAt: 1000,
    checkout: 'main',
    cwd: root,
    sessionId,
    actor: 'agent:orchestrator',
    interactionId,
    release: { field: 'optionId', values: ['yes'] }
  }
}

function decisionRun(
  sessionId: SessionId,
  interactionId: string,
  extra: Partial<AutopilotDecisionRun> = {}
): AutopilotDecisionRun {
  return { ...requestOf(sessionId, interactionId), phase: 'active', ...extra }
}

type State = Awaited<ReturnType<AutopilotQuestionSessions['inspect']>>

/** Der echte Speicher; `add` legt einen Lauf so ab, wie ihn ein früherer Prozess hinterließ. */
function realStore() {
  const data = memoryAppData()
  const runs = createAutopilotDecisionStore(data.appData, { error: vi.fn() }, 'posix')
  const key = folderKey(root, 'posix')
  const stored = (): AutopilotDecisionRun[] => {
    const entry = asObject(data.files.get(APP_FILES.autopilotDecisions))[key]
    return Array.isArray(entry) ? entry : []
  }
  return Object.assign(runs, {
    add: (_root: string, run: AutopilotDecisionRun) =>
      data.files.set(APP_FILES.autopilotDecisions, { [key]: [...stored(), run] }),
    all: (_root: string) => stored()
  })
}

function setup() {
  const store = realStore()
  const books = new Map<string, FakeDecisions>([
    ['release-1', createFakeDecisions(String(root), 'release-1')],
    ['release-2', createFakeDecisions(String(root), 'release-2')]
  ])
  const states = new Map<SessionId, State>()
  const attachOf = new Map<SessionId, AttachId>([
    [first, attach('lauf1')],
    [second, attach('lauf2')],
    [bystander, attach('lauf3')]
  ])
  /** Sessions mit einem Terminal der App: Der Koordinator bekommt ihre Leihe nicht. */
  const attached = new Set<SessionId>()
  const sessions: AutopilotQuestionSessions = {
    lease: vi.fn(async (_id, work) => (attached.has(_id) ? undefined : work())) as AutopilotQuestionSessions['lease'],
    takeOver: vi.fn(async (id, stop) => {
      attached.delete(id)
      return stop()
    }),
    isTyping: vi.fn(() => false),
    inspect: vi.fn(async (_root, run) => states.get(run.sessionId) ?? ({ state: 'busy' } as const)),
    resumable: vi.fn<AutopilotQuestionSessions['resumable']>(async () => ({ value: true })),
    stop: vi.fn<AutopilotQuestionSessions['stop']>(async (run, attachId) => {
      states.set(run.sessionId, { state: 'stopped', attachId })
      return { value: true }
    }),
    resume: vi.fn<AutopilotQuestionSessions['resume']>(async (_root, run) => {
      states.set(run.sessionId, { state: 'busy' })
      return { value: true }
    })
  }
  const port: WorkflowDecisions = {
    verdict: vi.fn(
      async (environment, id, release) =>
        (await books.get(id)?.port.verdict(environment, id, release)) ?? ({ kind: 'open', cause: 'missing' } as const)
    )
  }
  let available = true
  const make = () =>
    createAutopilotDecisions({
      runs: store,
      sessions,
      decisions: () => (available ? port : undefined),
      body: (run, released) => `Entscheidung ${run.interactionId}: ${released.eventId}`
    })
  const free = (id: SessionId) => states.set(id, { state: 'free', attachId: attachOf.get(id)! })
  const state = (id: SessionId, next: State) => states.set(id, next)
  const phase = (id: SessionId) => store.all(String(root)).find((run) => run.sessionId === id)?.phase
  return {
    store,
    sessions,
    book: (id: string) => books.get(id)!,
    make,
    free,
    attached,
    state,
    phase,
    switchOff: () => {
      available = false
    }
  }
}

/** Bis der Lauf von `active` über `holding` nach `waiting` kam. */
async function untilWaiting(service: ReturnType<ReturnType<typeof setup>['make']>, rounds = 3) {
  for (let i = 0; i < rounds; i++) await service.tick(root)
}

describe('Autopilot-Lauf wartet auf eine benannte Entscheidung', () => {
  afterEach(() => vi.useRealTimers())

  it('hält fest, warum der Auftrag nach der Freigabe sicher nicht hinausging (cli-aufrufe/53)', async () => {
    const { store, sessions, book, make, free } = setup()
    vi.mocked(sessions.resume).mockResolvedValueOnce({ reason: 'flag-unknown' })
    const service = make()
    store.add(String(root), decisionRun(first, 'release-1'))
    free(first)
    await untilWaiting(service)
    book('release-1').answer('yes')
    await service.tick(root)
    expect(store.all(String(root))[0]).toMatchObject({ phase: 'uncertain', failure: 'flag-unknown' })
  })

  it('hält nur den betroffenen Lauf an und setzt ihn nach der Freigabe einmal fort', async () => {
    const { store, sessions, book, make, free, phase } = setup()
    store.add(String(root), decisionRun(first, 'release-1'))
    store.add(String(root), decisionRun(second, 'release-2'))
    const service = make()
    // Die Session des zweiten Laufs arbeitet noch: Sie wird weder angehalten noch geprüft freigegeben.
    free(first)
    free(bystander)
    await untilWaiting(service)
    expect(phase(first)).toBe('waiting')
    expect(phase(second)).toBe('active')
    expect(sessions.stop).toHaveBeenCalledTimes(1)
    expect(sessions.stop).toHaveBeenCalledWith(expect.objectContaining({ sessionId: first }), expect.anything())
    expect(vi.mocked(sessions.inspect).mock.calls.every(([, run]) => run.sessionId !== bystander)).toBe(true)

    book('release-2').answer('yes')
    await service.tick(root)
    expect(phase(second)).toBe('active')
    expect(phase(first)).toBe('waiting')

    book('release-1').answer('yes')
    await service.tick(root)
    expect(phase(first)).toBe('resumed')
    expect(sessions.resume).toHaveBeenCalledExactlyOnceWith(
      root,
      expect.objectContaining({ sessionId: first, answer: { id: 'e1', body: 'Entscheidung release-1: e1' } }),
      expect.any(Function)
    )
    expect(store.all(String(root)).find((run) => run.sessionId === first)?.released).toEqual({
      eventId: 'e1',
      version: 1
    })
  })

  it.each([
    ['ausstehende Antwort', (_: FakeDecisions): void => undefined, 'waiting'],
    ['eigener Text', (d: FakeDecisions): void => d.custom('Ja, aber erst morgen'), 'waiting'],
    ['Übergabe an einen anderen Agenten', (d: FakeDecisions): void => d.handOver(), 'waiting'],
    ['Ablehnung', (d: FakeDecisions): void => d.decline(), 'refused'],
    ['andere Option', (d: FakeDecisions): void => d.answer('no'), 'refused'],
    ['Ablauf', (d: FakeDecisions): void => d.expire(), 'refused'],
    ['Schließen', (d: FakeDecisions): void => d.close(), 'refused']
  ] as const)('setzt bei %s nicht fort', async (_, change, expected) => {
    const { store, sessions, book, make, free, phase } = setup()
    store.add(String(root), decisionRun(first, 'release-1'))
    const service = make()
    free(first)
    await untilWaiting(service)
    change(book('release-1'))
    for (let i = 0; i < 3; i++) await service.tick(root)
    expect(phase(first)).toBe(expected)
    expect(sessions.resume).not.toHaveBeenCalled()
  })

  it('rückt ohne den Port der Interaktionsseiten nicht vor', async () => {
    const { store, sessions, book, make, free, phase, switchOff } = setup()
    store.add(String(root), decisionRun(first, 'release-1'))
    const service = make()
    free(first)
    await untilWaiting(service)
    switchOff()
    book('release-1').answer('yes')
    await untilWaiting(service)
    expect(phase(first)).toBe('waiting')
    expect(sessions.resume).not.toHaveBeenCalled()
  })

  it('setzt nach Neustart, zwei Koordinatoren und wiederholter Zustellung höchstens einmal fort', async () => {
    const { store, sessions, book, make, free, phase } = setup()
    store.add(String(root), decisionRun(first, 'release-1'))
    free(first)
    await untilWaiting(make())
    book('release-1').answer('yes')
    // Zwei Fenster oder ein neuer Prozess: beide lesen denselben Stand, nur einer schreibt `resuming`.
    await Promise.all([make().tick(root), make().tick(root)])
    for (let i = 0; i < 3; i++) await make().tick(root)
    expect(phase(first)).toBe('resumed')
    expect(sessions.resume).toHaveBeenCalledTimes(1)
  })

  it('setzt nach einem Absturz zwischen Vormerken und Fortsetzen nicht erneut fort und endet unklar (I8)', async () => {
    const { store, sessions, book, make, phase } = setup()
    const stoppedId = attach('lauf1')
    store.add(
      String(root),
      decisionRun(first, 'release-1', { phase: 'resuming', stoppedId, released: { eventId: 'e1', version: 1 } })
    )
    book('release-1').answer('yes')
    for (let i = 0; i < 3; i++) await make().tick(root)
    // Kein Prozess setzt diesen Lauf mehr fort: Er endet als `uncertain`, die Session bleibt, wie sie ist.
    expect(phase(first)).toBe('uncertain')
    expect(sessions.inspect).not.toHaveBeenCalled()
    expect(sessions.resume).not.toHaveBeenCalled()
  })

  it('lässt eine verbrauchte Freigabe nicht noch einmal fortsetzen, erst eine neue Antwort', async () => {
    const { store, sessions, book, make, free, phase } = setup()
    book('release-1').answer('yes')
    store.add(String(root), decisionRun(first, 'release-1', { spent: ['e1'] }))
    const service = make()
    free(first)
    await untilWaiting(service)
    await service.tick(root)
    expect(phase(first)).toBe('waiting')
    book('release-1').correct('yes')
    await service.tick(root)
    expect(phase(first)).toBe('resumed')
    expect(sessions.resume).toHaveBeenCalledOnce()
  })

  it('versucht nach einem unbestätigten Stoppen nichts weiter und bleibt vorgemerkt', async () => {
    const { store, sessions, book, make, free, phase } = setup()
    store.add(String(root), decisionRun(first, 'release-1'))
    vi.mocked(sessions.stop).mockResolvedValue({ reason: 'failed' })
    free(first)
    book('release-1').answer('yes')
    for (let i = 0; i < 3; i++) await make().tick(root)
    expect(phase(first)).toBe('holding')
    expect(sessions.stop).toHaveBeenCalledTimes(1)
    expect(sessions.resume).not.toHaveBeenCalled()
  })

  it.each([false, true])(
    'nennt den Grund, wenn schon das Anhalten nicht geht, und endet gleich (cli-aufrufe/65), Terminal: %s',
    async (withTerminal) => {
      const { store, sessions, book, make, free, phase, attached } = setup()
      store.add(String(root), decisionRun(first, 'release-1'))
      vi.mocked(sessions.stop).mockResolvedValue({ reason: 'flag-unknown' })
      if (withTerminal) attached.add(first)
      free(first)
      book('release-1').answer('yes')
      const service = make()
      for (let i = 0; i < 3; i++) await service.tick(root)
      expect(phase(first)).toBe('uncertain')
      expect(await unsentDecisions(store, root)).toEqual([
        { id: 'release-1:' + store.all(String(root))[0]?.startedAt, sessionId: first, failure: 'flag-unknown' }
      ])
      expect(sessions.stop).toHaveBeenCalledOnce()
      expect(sessions.resume).not.toHaveBeenCalled()
    }
  )

  it.each([false, true])(
    'hält eine Session, die sich nicht fortsetzen ließe, gar nicht erst an und nennt den Grund (agent-inbox/62), Terminal: %s',
    async (withTerminal) => {
      const { store, sessions, book, make, free, phase, attached } = setup()
      store.add(String(root), decisionRun(first, 'release-1'))
      vi.mocked(sessions.resumable).mockResolvedValue({ reason: 'session-bypass' })
      if (withTerminal) attached.add(first)
      free(first)
      book('release-1').answer('yes')
      const service = make()
      for (let i = 0; i < 3; i++) await service.tick(root)
      expect(phase(first)).toBe('uncertain')
      expect(await unsentDecisions(store, root)).toMatchObject([{ sessionId: first, failure: 'session-bypass' }])
      expect(sessions.takeOver).not.toHaveBeenCalled()
      expect(sessions.stop).not.toHaveBeenCalled()
    }
  )

  describe('Claude nennt die Session ohne Prozess oder gar nicht (agent-inbox/62)', () => {
    async function followed(extra: Partial<AutopilotDecisionRun> = {}) {
      vi.useFakeTimers()
      const world = setup()
      world.store.add(String(root), decisionRun(first, 'release-1', extra))
      const scope = world.make().follow(root)
      return { ...world, scope, later: (ms: number) => vi.advanceTimersByTimeAsync(ms) }
    }

    it('endet nach drei Minuten mit dem Grund, statt still zu warten', async () => {
      const { state, phase, store, scope, later } = await followed()
      state(first, { state: 'unknown' })
      await later(170_000)
      expect(phase(first)).toBe('active')
      await later(20_000)
      expect(phase(first)).toBe('uncertain')
      expect(await unsentDecisions(store, root)).toMatchObject([{ failure: 'session-unreachable' }])
      scope.dispose()
    })

    it('nennt die Ursache, wenn sie bekannt ist', async () => {
      const { state, store, scope, later } = await followed()
      state(first, { state: 'unknown', cause: 'session-empty' })
      await later(190_000)
      expect(await unsentDecisions(store, root)).toMatchObject([{ failure: 'session-empty' }])
      scope.dispose()
    })

    it('startet Claude sie nach 80 s neu, geht der Lauf weiter; die Frist beginnt danach von vorn', async () => {
      const { state, phase, free, scope, later } = await followed()
      state(first, { state: 'unknown' })
      await later(80_000)
      state(first, { state: 'busy' })
      await later(3_000)
      state(first, { state: 'unknown' })
      await later(150_000)
      expect(phase(first)).toBe('active')
      free(first)
      await later(6_000)
      expect(phase(first)).toBe('waiting')
      scope.dispose()
    })

    it('angehalten wartet er auf die offene Entscheidung; erst nach ihr zählt die Frist', async () => {
      const { state, phase, store, book, scope, later } = await followed({
        phase: 'waiting',
        stoppedId: attach('lauf1')
      })
      state(first, { state: 'unknown' })
      await later(600_000)
      expect(phase(first)).toBe('waiting')
      book('release-1').answer('yes')
      await later(190_000)
      expect(phase(first)).toBe('uncertain')
      expect(await unsentDecisions(store, root)).toMatchObject([{ failure: 'session-unreachable' }])
      scope.dispose()
    })
  })

  it('hält eine Session nicht an, solange es die benannte Entscheidung nicht gibt', async () => {
    const { store, sessions, make, free, phase } = setup()
    store.add(String(root), decisionRun(first, 'release-9'))
    free(first)
    for (let i = 0; i < 3; i++) await make().tick(root)
    expect(phase(first)).toBe('active')
    expect(sessions.inspect).not.toHaveBeenCalled()
    expect(sessions.stop).not.toHaveBeenCalled()
  })

  it('meldet wiederholt an, ohne einen fortgesetzten Lauf zurückzusetzen, und verbraucht seine Freigabe', async () => {
    const { store, sessions, book, make, free, phase } = setup()
    const service = make()
    const asked = requestOf(first, 'release-1')
    expect(await service.wait(root, asked)).toBe('registered')
    free(first)
    await untilWaiting(service)
    book('release-1').answer('yes')
    await service.tick(root)
    expect(phase(first)).toBe('resumed')
    // Nach einem Neustart meldet der Autopilot denselben Lauf erneut an: Er bleibt fortgesetzt.
    expect(await make().wait(root, asked)).toBe('known')
    expect(phase(first)).toBe('resumed')
    // Ein neuer Lauf derselben Interaktion übernimmt die verbrauchte Freigabe und wartet auf eine neue.
    expect(await service.wait(root, { ...asked, sessionId: second, startedAt: 2000 })).toBe('registered')
    expect(store.all(String(root)).find((run) => run.sessionId === second)?.spent).toEqual(['e1'])
    free(second)
    for (let i = 0; i < 4; i++) await service.tick(root)
    expect(phase(second)).toBe('waiting')
    expect(sessions.resume).toHaveBeenCalledOnce()
  })

  it('folgt der Umgebung im Takt und endet mit dem Disposable', async () => {
    vi.useFakeTimers()
    const { store, book, make, free, phase } = setup()
    store.add(String(root), decisionRun(first, 'release-1'))
    free(first)
    const scope = make().follow(root)
    await vi.advanceTimersByTimeAsync(4500)
    expect(phase(first)).toBe('waiting')
    scope.dispose()
    book('release-1').answer('yes')
    await vi.advanceTimersByTimeAsync(4500)
    expect(phase(first)).toBe('waiting')
  })
})

describe('Entscheidungslauf, dessen Session ein Terminal der App zeigt', () => {
  afterEach(() => vi.useRealTimers())
  function shown(extra: Partial<AutopilotDecisionRun> = {}) {
    const world = setup()
    world.store.add(String(root), decisionRun(first, 'release-1', extra))
    world.attached.add(first)
    world.free(first)
    return { ...world, service: world.make() }
  }

  it('lässt die Session stehen, solange die Entscheidung offen ist', async () => {
    const { service, sessions, phase } = shown()
    await untilWaiting(service)
    expect(phase(first)).toBe('active')
    expect(sessions.takeOver).not.toHaveBeenCalled()
  })

  it('hält eine Ablehnung fest, ohne das Terminal zu trennen', async () => {
    const { service, sessions, book, phase } = shown()
    book('release-1').decline()
    await service.tick(root)
    expect(phase(first)).toBe('refused')
    expect(sessions.takeOver).not.toHaveBeenCalled()
  })

  it('übernimmt nach der Freigabe die freie Session und sendet genau einmal', async () => {
    const { service, sessions, book, phase } = shown()
    book('release-1').answer('yes')
    await untilWaiting(service, 5)
    expect(sessions.takeOver).toHaveBeenCalledOnce()
    expect(phase(first)).toBe('resumed')
    expect(sessions.resume).toHaveBeenCalledOnce()
  })

  it('stört nach der Freigabe weder eine arbeitende Session noch einen tippenden Nutzer', async () => {
    const { service, sessions, book, phase, state, free } = shown()
    book('release-1').answer('yes')
    state(first, { state: 'busy' })
    await service.tick(root)
    free(first)
    vi.mocked(sessions.isTyping).mockReturnValue(true)
    await service.tick(root)
    expect(sessions.takeOver).not.toHaveBeenCalled()
    expect(phase(first)).toBe('active')
  })

  it.each([true, false])('geweckt, während sie wartete (Terminal: %s): wieder aktiv', async (terminal) => {
    const { service, attached, phase, state } = shown({ phase: 'waiting', stoppedId: attach('lauf1') })
    if (!terminal) attached.delete(first)
    state(first, { state: 'busy' })
    await service.tick(root)
    expect(phase(first)).toBe('active')
  })

  it('wartet weiter, wenn sicher nichts startete, und sendet dann einmal', async () => {
    const { service, sessions, book, attached, phase, store } = shown()
    attached.delete(first)
    vi.mocked(sessions.resume).mockResolvedValueOnce({ reason: 'not-sent' })
    await untilWaiting(service)
    book('release-1').answer('yes')
    await service.tick(root)
    expect(phase(first)).toBe('waiting')
    expect(store.all(String(root))[0]?.released).toBeUndefined()
    await service.tick(root)
    expect(phase(first)).toBe('resumed')
    expect(sessions.resume).toHaveBeenCalledTimes(2)
  })
})
