// Eine beantwortete Rückfrage geht nicht verloren (agent-inbox/13): Unbeteiligte Änderungen der Inbox, ein gescheiterter
// Stopp, ein Entwurf im Terminal und der Schlaf des Rechners beenden den Lauf nicht; was ihn wirklich beendet, sagt er.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import type { AutopilotQuestionSessions } from '@src/main/agent-inbox'
import { answerInboxQuestion } from '@src/main/agent-inbox/question-actions'
import {
  actor,
  attachId,
  fixture,
  question,
  questionId,
  receiptId,
  root,
  snapshot,
  threadId
} from './autopilot-questions.testutil'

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
const answer = { id: receiptId, body: 'Ja.' }
const answered = (revision = 2) => snapshot([question, reply], revision)
const empty = (revision: number, more: Partial<InboxSnapshot> = {}): InboxSnapshot => ({
  ...snapshot([question], revision),
  threads: [],
  ...more
})

type World = ReturnType<typeof fixture>
async function ticks(world: World, count = 1): Promise<void> {
  const scope = world.service.follow(root)
  await vi.advanceTimersByTimeAsync(1500 * (count - 1) + 1)
  scope.dispose()
}
const unattached = (world: World) => vi.mocked(world.sessions.lease).mockResolvedValue(undefined)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Senden der Antwort', () => {
  /** Ein Fortsetzen, das wie `resumeQuestion` erst kurz vor dem Prozessstart fragt, ob es noch gilt. */
  const guarded = (before: () => void): AutopilotQuestionSessions['resume'] =>
    vi.fn<AutopilotQuestionSessions['resume']>(async (_root, _run, live) => {
      before()
      return live() ? { value: true } : { reason: 'not-sent' }
    })

  it('geht weiter, wenn inzwischen eine andere Nachricht oder ein Commit kam', async () => {
    const world = fixture(answered(), 'waiting', { answer })
    world.state({ state: 'stopped', attachId })
    world.sessions.resume = guarded(() => world.send({ ...answered(3), checkout: 'main', diagnostics: [] }))
    await ticks(world)
    expect(world.read().phase).toBe('resumed')
  })

  it('wartet weiter und sendet beim nächsten Mal, wenn sicher nichts startete', async () => {
    const world = fixture(answered(), 'waiting', { answer })
    world.state({ state: 'stopped', attachId })
    vi.mocked(world.sessions.resume).mockResolvedValueOnce({ reason: 'not-sent' })
    await ticks(world)
    expect(world.read()).toMatchObject({ phase: 'waiting', stoppedId: attachId, answer })
    await ticks(world)
    expect(world.read().phase).toBe('resumed')
    expect(world.sessions.resume).toHaveBeenCalledTimes(2)
  })

  it('wartet weiter, wenn die Abfrage vor dem Start scheitert', async () => {
    const world = fixture(answered(), 'waiting', { answer })
    vi.mocked(world.sessions.inspect)
      .mockResolvedValueOnce({ state: 'stopped', attachId })
      .mockRejectedValueOnce(new Error('claude agents'))
    world.state({ state: 'stopped', attachId })
    await ticks(world)
    expect(world.read().phase).toBe('waiting')
    expect(world.sessions.resume).not.toHaveBeenCalled()
  })

  it('endet nach einer Minute ohne Start als unklar, statt für immer neu zu versuchen', async () => {
    const world = fixture(answered(), 'waiting', { answer })
    world.state({ state: 'stopped', attachId })
    vi.mocked(world.sessions.resume).mockResolvedValue({ reason: 'not-sent' })
    await ticks(world, 45)
    expect(world.read().phase).toBe('uncertain')
  })

  it('sendet nach einem unklaren Ergebnis nie ein zweites Mal', async () => {
    const world = fixture(answered(), 'waiting', { answer })
    world.state({ state: 'stopped', attachId })
    vi.mocked(world.sessions.resume).mockResolvedValue({ reason: 'unclear' })
    await ticks(world, 60)
    expect(world.read().phase).toBe('uncertain')
    expect(world.sessions.resume).toHaveBeenCalledOnce()
  })
})

describe('Gescheiterter Stopp', () => {
  it('bleibt vorgemerkt; ein doch bestätigter Stopp führt zum Warten', async () => {
    const world = fixture(snapshot())
    vi.mocked(world.sessions.stop).mockResolvedValue({ reason: 'failed' })
    world.state({ state: 'free', attachId })
    await ticks(world, 4)
    expect(world.read().phase).toBe('holding')
    expect(world.sessions.stop).toHaveBeenCalledOnce()
    world.state({ state: 'stopped', attachId })
    await ticks(world)
    expect(world.read().phase).toBe('waiting')
  })

  it('arbeitet die Session wieder, ist der Lauf gleich wieder aktiv', async () => {
    const world = fixture(snapshot(), 'holding', { stoppedId: attachId })
    world.state({ state: 'busy' })
    await ticks(world)
    expect(world.read().phase).toBe('active')
  })

  it('beantwortet, aber dreimal nicht anzuhalten: Der Lauf endet und sagt es', async () => {
    const world = fixture(answered(), 'active', { answer })
    vi.mocked(world.sessions.stop).mockResolvedValue({ reason: 'failed' })
    world.state({ state: 'free', attachId })
    await ticks(world, 200)
    expect(world.read().phase).toBe('uncertain')
    expect(world.sessions.stop).toHaveBeenCalledTimes(3)
    expect(world.sessions.resume).not.toHaveBeenCalled()
  })
})

describe('Schon das Anhalten geht nicht (cli-aufrufe/65)', () => {
  it('beantwortet: Der Lauf endet gleich und nennt den Grund', async () => {
    const world = fixture(answered(), 'active', { answer })
    vi.mocked(world.sessions.stop).mockResolvedValue({ reason: 'flag-unknown' })
    world.state({ state: 'free', attachId })
    await ticks(world, 2)
    expect(world.read()).toMatchObject({ phase: 'uncertain', failure: 'flag-unknown' })
    expect(world.sessions.stop).toHaveBeenCalledOnce()
    expect(world.sessions.resume).not.toHaveBeenCalled()
  })

  it('noch offen: Der Lauf wartet; ist das Flag bis zur Antwort weg, geht sie hinaus', async () => {
    const world = fixture(snapshot())
    vi.mocked(world.sessions.stop).mockResolvedValueOnce({ reason: 'flag-unknown' })
    world.state({ state: 'free', attachId })
    const scope = world.service.follow(root)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(world.read()).toMatchObject({ phase: 'holding' })
    await world.runs.update(root, world.read(), { answer })
    world.send(answered())
    await vi.advanceTimersByTimeAsync(70_000)
    expect(world.sessions.stop).toHaveBeenCalledTimes(2)
    expect(world.read().failure).toBeUndefined()
    world.state({ state: 'stopped', attachId })
    await vi.advanceTimersByTimeAsync(6_000)
    expect(world.read().phase).toBe('resumed')
    scope.dispose()
  })
})

describe('Die Session ließe sich nicht fortsetzen (agent-inbox/62)', () => {
  it.each([true, false])('hält sie nicht an und nennt den Grund an der Antwort (Terminal: %s)', async (terminal) => {
    const world = fixture(answered(), 'active', { answer })
    vi.mocked(world.sessions.resumable).mockResolvedValue({ reason: 'session-options-unreadable' })
    if (terminal) unattached(world)
    world.state({ state: 'free', attachId })
    await ticks(world, 2)
    expect(world.read()).toMatchObject({ phase: 'uncertain', failure: 'session-options-unreadable' })
    expect(world.sessions.takeOver).not.toHaveBeenCalled()
    expect(world.sessions.stop).not.toHaveBeenCalled()
  })

  it('nicht erreichbar, aber ohne Antwort: wartet weiter', async () => {
    const world = fixture(snapshot([question], 2), 'active')
    world.state({ state: 'unknown' })
    await ticks(world, 400)
    expect(world.read().phase).toBe('active')
  })

  it('ohne einen Zug: endet mit „Session ohne Verlauf“', async () => {
    const world = fixture(answered(), 'active', { answer })
    world.state({ state: 'unknown', cause: 'session-empty' })
    await ticks(world, 115)
    expect(world.read().phase).toBe('active')
    await ticks(world, 10)
    expect(world.read()).toMatchObject({ phase: 'uncertain', failure: 'session-empty' })
  })
})

describe('Der Nutzer tippt im Terminal der Session', () => {
  it('Minimap trennt es nicht und wartet länger als eine Minute, bis der Entwurf weg ist', async () => {
    const world = fixture(answered(), 'active', { answer })
    unattached(world)
    world.state({ state: 'free', attachId })
    vi.mocked(world.sessions.isTyping).mockReturnValue(true)
    await ticks(world, 60)
    expect(world.sessions.takeOver).not.toHaveBeenCalled()
    expect(world.read().phase).toBe('active')
    vi.mocked(world.sessions.isTyping).mockReturnValue(false)
    await ticks(world)
    expect(world.sessions.stop).toHaveBeenCalledOnce()
  })

  it('hält auch eine Session ohne Terminal nicht an, in der noch ein Entwurf steht', async () => {
    const world = fixture(snapshot())
    world.state({ state: 'free', attachId })
    vi.mocked(world.sessions.isTyping).mockReturnValue(true)
    await ticks(world, 3)
    expect(world.sessions.stop).not.toHaveBeenCalled()
    expect(world.read().phase).toBe('active')
  })
})

it('zählt den Schlaf des Rechners nicht zur Frist', async () => {
  const world = fixture(answered(), 'active', { answer })
  world.state({ state: 'unknown' })
  await ticks(world, 3)
  vi.setSystemTime(Date.now() + 8 * 3_600_000)
  await ticks(world, 3)
  expect(world.read().phase).toBe('active')
})

describe('Die Unterhaltung ist weg', () => {
  it('beendet den Lauf erst nach mehreren vollständigen Lesungen', async () => {
    const world = fixture(empty(2), 'waiting')
    await ticks(world, 5)
    expect(world.read().phase).toBe('waiting')
    await ticks(world, 30)
    expect(world.read().phase).toBe('dismissed')
  })

  it('zählt weder unvollständige Lesungen noch eine unlesbare Unterhaltung', async () => {
    const entry = `.minimap/chats/${threadId}/thread.json`
    const broken = { diagnostics: [{ entry, kind: 'thread' as const, reason: 'invalid' as never }] }
    for (const more of [{ checkout: undefined }, broken]) {
      const world = fixture(empty(2, more as Partial<InboxSnapshot>), 'waiting')
      await ticks(world, 60)
      expect(world.read().phase).toBe('waiting')
    }
  })

  it('beginnt neu zu zählen, wenn sie wieder da ist', async () => {
    const world = fixture(empty(2), 'waiting')
    await ticks(world, 15)
    world.send(snapshot([question], 3))
    await ticks(world)
    world.send(empty(4))
    await ticks(world, 15)
    expect(world.read().phase).toBe('waiting')
  })
})

describe('Der Lauf des Autopiloten ist zu Ende', () => {
  it('Minimap hält die Session nicht mehr an und setzt sie nicht fort', async () => {
    const open = fixture(snapshot())
    open.state({ state: 'free', attachId })
    open.ended.mockReturnValue(true)
    await ticks(open, 2)
    expect(open.read().phase).toBe('dismissed')
    expect(open.sessions.stop).not.toHaveBeenCalled()
  })

  it('eine schon veröffentlichte Antwort nennt an der Frage, dass sie nicht hinausging', async () => {
    const world = fixture(answered(), 'waiting', { answer })
    world.state({ state: 'stopped', attachId })
    world.ended.mockReturnValue(true)
    await ticks(world)
    expect(world.read()).toMatchObject({ phase: 'dismissed', failure: 'run-ended' })
    expect(world.sessions.resume).not.toHaveBeenCalled()
  })

  it.each(['vor', 'nach'])(
    'eine Antwort %s dem nächsten Takt wird abgelehnt, nichts wird veröffentlicht',
    async (when) => {
      const world = fixture(snapshot(), 'waiting')
      world.ended.mockReturnValue(true)
      if (when === 'nach') await ticks(world)
      const publishMessage = vi.fn()
      const action = { threadId, messageId: questionId, action: { kind: 'answer' as const, note: 'Ja.' } }
      expect(await answerInboxQuestion({ publishMessage }, root, snapshot(), action, world.service)).toEqual({
        reason: 'run-ended'
      })
      expect(publishMessage).not.toHaveBeenCalled()
    }
  )
})

describe('Beleg nach einem gescheiterten Veröffentlichen', () => {
  const send = (world: World, reason: 'too-large' | 'failed') =>
    answerInboxQuestion(
      { publishMessage: vi.fn(async () => ({ reason })) },
      root,
      snapshot(),
      { threadId, messageId: questionId, action: { kind: 'answer', note: 'Ja.' } },
      world.service
    )

  it('fällt weg, wenn sicher nichts geschrieben wurde', async () => {
    const world = fixture(snapshot(), 'waiting')
    expect(await send(world, 'too-large')).toEqual({ reason: 'too-large' })
    expect(world.read().answer).toBeUndefined()
  })

  it('bleibt, wenn die Datei doch entstanden sein kann', async () => {
    const world = fixture(snapshot(), 'waiting')
    expect(await send(world, 'failed')).toEqual({ reason: 'failed' })
    expect(world.read().answer?.body).toBe('Ja.')
  })
})
