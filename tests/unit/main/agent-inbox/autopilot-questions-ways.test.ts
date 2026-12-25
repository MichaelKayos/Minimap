// Wege einer Rückfrage des Autopiloten (agent-inbox/13): Nachrichten der Version 2 ohne Session, Schließen ohne Antwort,
// ein angehängtes Terminal und Zustände, in denen nichts gesendet wird.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import type { AutopilotQuestionRun } from '@src/main/ports/autopilot-questions'
import { sid } from '@tests/fakes/session-id'
import {
  actor,
  attachId,
  fixture,
  question,
  questionId,
  receiptId,
  root,
  snapshot
} from './autopilot-questions.testutil'

const { sessionId: _session, ...withoutSession } = question
/** Wie der Koordinator der Inbox sie veröffentlicht: ohne Session. */
const published: InboxMessage = { ...withoutSession, schemaVersion: 2 }
const v2 = { schemaVersion: 2 }
const asked = (messages: InboxMessage[] = [published], revision = 1, thread: object = v2): InboxSnapshot =>
  snapshot(messages, revision, thread)
const from = (fields: Partial<InboxMessage>): InboxMessage => ({
  ...published,
  id: receiptId,
  from: 'human:owner',
  to: [actor],
  replyTo: questionId,
  expectsResponse: false,
  body: 'Ja.',
  ...fields
})
const reply = from({ kind: 'response', questionAction: 'answer' })
const dismissal = from({ kind: 'status', questionAction: 'dismiss', to: ['human:owner'] })
/** Wie die Inbox den Lauf anmeldet: an keinen Commit gebunden. */
const registered: Partial<AutopilotQuestionRun> = { checkout: null }
const answer = { id: 'beleg', body: 'Ja.' }

type World = ReturnType<typeof fixture>
async function ticks(world: World, count = 1): Promise<void> {
  const scope = world.service.follow(root)
  await vi.advanceTimersByTimeAsync(1500 * (count - 1) + 1)
  scope.dispose()
}

describe('Rückfrage ohne Session in der Nachricht', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('gehört zur Session des bekannten Laufs, auch nach einem Commit', async () => {
    const world = fixture(asked(), 'active', registered)
    world.state({ state: 'free', attachId })
    await ticks(world)
    expect(world.sessions.stop).toHaveBeenCalledOnce()
  })

  it('gehört nicht zum Lauf, wenn sie eine andere Session nennt', async () => {
    const other = sid('00000000-0000-4000-8000-0000000000ff')
    const world = fixture(snapshot([{ ...question, sessionId: other }]), 'active', registered)
    world.state({ state: 'free', attachId })
    await ticks(world, 2)
    expect(world.sessions.stop).not.toHaveBeenCalled()
  })

  it('geht mit der Antwort weiter, deren Nummer erst die Veröffentlichung vergibt', async () => {
    const world = fixture(asked([published, reply], 2), 'waiting', { ...registered, answer })
    world.state({ state: 'stopped', attachId })
    await ticks(world)
    expect(world.sessions.resume).toHaveBeenCalledOnce()
    expect(world.read().phase).toBe('resumed')
  })

  it('merkt die Antwort vor dem Veröffentlichen; scheitert es, ersetzt sie der nächste Versuch', async () => {
    const world = fixture(asked(), 'waiting', registered)
    const publish = vi.fn(async () => {
      expect(world.read().answer).toEqual(answer)
      return { reason: 'unavailable' as const }
    })
    const snap = asked()
    expect(await world.service.answer(root, snap, published, answer, publish)).toEqual({ reason: 'unavailable' })
    const second = { id: 'beleg', body: 'Doch lieber nein.' }
    const sent = { ok: true as const, id: receiptId }
    expect(await world.service.answer(root, snap, published, second, async () => sent)).toEqual(sent)
    expect(world.read().answer).toEqual(second)
  })

  it('zwei gleichzeitige Antworten: Es gilt die veröffentlichte', async () => {
    const world = fixture(asked(), 'waiting', registered)
    const done = { ok: true as const, id: receiptId }
    const results = await Promise.all([
      world.service.answer(root, asked(), published, answer, async () => done),
      world.service.answer(root, asked(), published, { id: 'beleg', body: 'Nein.' }, async () => ({
        reason: 'changed' as const
      }))
    ])
    expect(results).toEqual([done, { reason: 'changed' }])
    expect(world.read().answer).toEqual(answer)
  })
})

describe('Ende einer Rückfrage ohne Fortsetzen', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  for (const phase of ['active', 'holding', 'waiting'] as const)
    it(`geschlossen in „${phase}“: Der Lauf wartet nicht mehr, nichts wird gesendet`, async () => {
      const world = fixture(asked([published, dismissal], 2), phase, registered)
      world.state({ state: 'stopped', attachId })
      await ticks(world, 2)
      expect(world.read().phase).toBe('dismissed')
      expect(world.sessions.stop).not.toHaveBeenCalled()
      expect(world.sessions.resume).not.toHaveBeenCalled()
    })

  it('archivierte Unterhaltung: Der Lauf wartet nicht mehr', async () => {
    const world = fixture(asked([published], 2, { ...v2, lifecycle: 'archived' }), 'waiting', registered)
    await ticks(world)
    expect(world.read().phase).toBe('dismissed')
  })

  it('eine Unterhaltung, die der Stand nicht kennt, ändert nichts', async () => {
    const world = fixture({ ...asked(), threads: [] }, 'waiting', registered)
    await ticks(world, 3)
    expect(world.read().phase).toBe('waiting')
  })

  it('ein früherer Prozess verlor den Lauf beim Senden: unklar, kein zweites Senden', async () => {
    const world = fixture(asked([published, reply], 2), 'resuming', { ...registered, answer, stoppedId: attachId })
    world.state({ state: 'stopped', attachId })
    await ticks(world, 2)
    expect(world.read().phase).toBe('uncertain')
    expect(world.sessions.resume).not.toHaveBeenCalled()
  })
})

describe('Session der Rückfrage', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('angehängt: Sie bleibt bis zur Antwort stehen, dann hält Minimap sie über den eigenen Weg an', async () => {
    const world = fixture(asked(), 'active', registered)
    vi.mocked(world.sessions.lease).mockResolvedValue(undefined)
    world.state({ state: 'free', attachId })
    await ticks(world, 3)
    expect(world.sessions.takeOver).not.toHaveBeenCalled()

    const answered = fixture(asked([published, reply], 2), 'active', { ...registered, answer })
    vi.mocked(answered.sessions.lease).mockResolvedValue(undefined)
    answered.state({ state: 'free', attachId })
    await ticks(answered)
    expect(answered.sessions.takeOver).toHaveBeenCalledOnce()
    expect(answered.sessions.stop).toHaveBeenCalledOnce()
    expect(answered.read().phase).toBe('holding')
  })

  it('angehängt und beschäftigt: Minimap trennt nichts', async () => {
    const world = fixture(asked([published, reply], 2), 'active', { ...registered, answer })
    vi.mocked(world.sessions.lease).mockResolvedValue(undefined)
    world.state({ state: 'busy' })
    await ticks(world, 60)
    expect(world.sessions.takeOver).not.toHaveBeenCalled()
    expect(world.read().phase).toBe('active')
  })

  it('schon beendet: Der Lauf wartet auf die Antwort', async () => {
    const world = fixture(asked(), 'active', registered)
    world.state({ state: 'stopped', attachId })
    await ticks(world)
    expect(world.read()).toMatchObject({ phase: 'waiting', stoppedId: attachId })
  })

  it('vom Nutzer wieder geweckt: erst wieder anhalten, dann senden', async () => {
    const world = fixture(asked([published, reply], 2), 'waiting', { ...registered, answer })
    world.state({ state: 'busy' })
    await ticks(world)
    expect(world.read().phase).toBe('active')
    expect(world.read().stoppedId).toBeUndefined()
    expect(world.sessions.resume).not.toHaveBeenCalled()
  })

  it('beantwortet, aber der Zustand bleibt unklar: Der Lauf endet, statt für immer zu warten', async () => {
    const world = fixture(asked([published, reply], 2), 'active', { ...registered, answer })
    world.state({ state: 'unknown' })
    await ticks(world, 80)
    expect(world.read().phase).toBe('active')
    await ticks(world, 45)
    expect(world.read()).toMatchObject({ phase: 'uncertain', failure: 'session-unreachable' })
    expect(world.sessions.resume).not.toHaveBeenCalled()
  })

  it('der Stopp wirkte nicht: nach einer Minute hält Minimap sie noch einmal an', async () => {
    const world = fixture(asked(), 'holding', { ...registered, stoppedId: attachId })
    world.state({ state: 'free', attachId })
    await ticks(world, 20)
    expect(world.read().phase).toBe('holding')
    expect(world.sessions.stop).not.toHaveBeenCalled()
    await ticks(world, 45)
    expect(world.sessions.stop).toHaveBeenCalledOnce()
  })

  it('nennt den Grund je Frage, wenn die Antwort sicher nicht hinausging', async () => {
    const world = fixture(asked([published, reply], 2), 'waiting', { ...registered, answer })
    world.state({ state: 'stopped', attachId })
    vi.mocked(world.sessions.resume).mockResolvedValue({ reason: 'too-large' })
    const changed = vi.fn()
    const watch = world.service.failures.watch(root, changed)
    expect(await watch.read()).toEqual({})
    await ticks(world)
    expect(changed).toHaveBeenLastCalledWith({ [questionId]: 'too-large' })
    watch.dispose()
  })
})
