/** Der Ausgang eines Turns für die Zustellung der Inbox: was `collectTurn` aus den Ereignissen macht. */
import { describe, expect, it, vi } from 'vitest'
import { brokenStarts } from '@tests/fakes/broken-turn-starts'
import { collectTurn } from '@src/main/agent-inbox/turn-outcome'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath, type SessionId } from '@src/shared/brands'

const own = '00000000-0000-4000-8000-000000000001' as SessionId
const other = '00000000-0000-4000-8000-000000000002' as SessionId
const bound = (sessionId: SessionId): TurnEvent => ({ kind: 'session-bound', sessionId })
const decision = { kind: 'reply' as const, body: 'Ja.' }
const reply: TurnEvent = { kind: 'result', decision }

const inputOf = (kind: 'new' | 'resume'): TurnInput => ({
  cwd: absolutePath('/projects/demo'),
  threadId: 't1',
  agentId: 'pruefer',
  deliveryId: 'd1',
  runId: 'r1',
  session: { kind, id: own },
  prompt: 'Frage',
  capabilityProfile: 'read-only',
  deadline: 0
})

async function collect(kind: 'new' | 'resume', events: unknown[], abortAfter?: number) {
  const abort = new AbortController()
  const onText = vi.fn()
  const onSessionBound = vi.fn()
  const turns = {
    async *startTurn() {
      for (const [index, event] of events.entries()) {
        if (index === abortAfter) abort.abort()
        if (event instanceof Error) throw event
        yield event as TurnEvent
      }
    }
  }
  const outcome = await collectTurn(turns, inputOf(kind), abort.signal, onText, onSessionBound)
  return { outcome, text: onText.mock.calls.flat().join(''), sessions: onSessionBound.mock.calls.flat() }
}

describe('Ausgang eines Turns der Inbox', () => {
  it.each<[string, 'new' | 'resume', unknown[], object]>([
    ['Ergebnis', 'new', [bound(own), reply], { decision }],
    ['Session danach verworfen', 'new', [{ ...reply, sessionEnded: true }], { decision, sessionEnded: true }],
    ['Freigabe nötig', 'new', [{ kind: 'permission-required' }, reply], { reason: 'permission-required' }],
    ['Fehlschlag', 'resume', [{ kind: 'failure', reason: 'offline' }], { reason: 'offline' }],
    ['fremde Session beim Fortsetzen', 'resume', [bound(other), reply], { reason: 'unclear' }],
    ['ungültiges Ereignis', 'new', [{ kind: 'neu' }, reply], { reason: 'invalid-result' }],
    ['ohne Abschluss', 'new', [bound(own)], { reason: 'unclear' }],
    ['Wurf', 'new', [new Error('weg')], { reason: 'unclear' }]
  ])('%s', async (_name, kind, events, expected) => {
    expect((await collect(kind, events)).outcome).toEqual(expected)
  })

  it.each(brokenStarts)('%s ist ein unklarer Ausgang (AGENT-36)', async (_name, startTurn) => {
    const { signal } = new AbortController()
    expect(await collectTurn({ startTurn }, inputOf('new'), signal, vi.fn())).toEqual({ reason: 'unclear' })
  })

  it('meldet nur die Session eines neuen Turns und Text nur bis zum Abbruch', async () => {
    const text = (chunk: string) => ({ kind: 'text-delta', text: chunk })
    expect(await collect('new', [bound(other), text('a'), text('b'), reply], 2)).toMatchObject({
      text: 'a',
      sessions: [other]
    })
    expect(await collect('resume', [bound(own), text('a'), reply])).toMatchObject({ text: 'a', sessions: [] })
  })
})
