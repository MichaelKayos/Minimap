// Ein Ticketlauf des Autopiloten wartet auf eine benannte Entscheidung (agent-driven-interactions/22, Q47): mit dem
// lokalen Fake der Interaktionsseiten, dem echten Speicher über App-Daten im Speicher und einer Ersatz-Session-Steuerung,
// ohne echte Hintergrundaufträge.
import { afterEach, describe, expect, it, vi } from 'vitest'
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
  const sessions: AutopilotQuestionSessions = {
    lease: async (_id, work) => work(),
    inspect: vi.fn(async (_root, run) => states.get(run.sessionId) ?? ({ state: 'busy' } as const)),
    stop: vi.fn(async (run, attachId) => {
      states.set(run.sessionId, { state: 'stopped', attachId })
      return true
    }),
    resume: vi.fn(async (_root, run) => {
      states.set(run.sessionId, { state: 'busy' })
      return true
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
  const phase = (id: SessionId) => store.all(String(root)).find((run) => run.sessionId === id)?.phase
  return {
    store,
    sessions,
    book: (id: string) => books.get(id)!,
    make,
    free,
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

  it('versucht nach einem unbestätigten Stoppen nichts weiter', async () => {
    const { store, sessions, book, make, free, phase } = setup()
    store.add(String(root), decisionRun(first, 'release-1'))
    vi.mocked(sessions.stop).mockResolvedValue(false)
    free(first)
    book('release-1').answer('yes')
    for (let i = 0; i < 3; i++) await make().tick(root)
    expect(phase(first)).toBe('uncertain')
    expect(sessions.stop).toHaveBeenCalledTimes(1)
    expect(sessions.resume).not.toHaveBeenCalled()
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
