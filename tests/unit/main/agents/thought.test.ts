/** Wie ein Gedanke das Ende seines Turns liest (agents-actors-and-personas/71): Antwort oder Grund, und welche Session bleibt. */
import { describe, expect, it } from 'vitest'
import { brokenStarts } from '@tests/fakes/broken-turn-starts'
import { runThought } from '@src/main/agents/thought'
import type { AgentTurns } from '@src/main/ports/agent-provider'
import type { TurnEvent } from '@src/shared/agent-provider'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'

const own = '00000000-0000-4000-8000-000000000001' as SessionId
const other = '00000000-0000-4000-8000-000000000002' as SessionId
const bound = (sessionId: SessionId): TurnEvent => ({ kind: 'session-bound', sessionId })
const reply: TurnEvent = { kind: 'result', decision: { kind: 'reply', body: 'Ja.' } }
const failure = (reason: Extract<TurnEvent, { kind: 'failure' }>['reason']): TurnEvent => ({ kind: 'failure', reason })

/** Ein Gedanke, dessen Turn so beginnt. */
const thinkWith = (kind: 'new' | 'resume', startTurn: AgentTurns['startTurn']) =>
  runThought(
    {
      connected: async () => true,
      turns: { startTurn },
      reserve: () => ({ dispose: () => undefined }),
      access: () => undefined,
      promptText: catalogueTexts('de')
    },
    {
      agentId: 'assistant',
      chat: 'c1',
      effectId: 'think:m1',
      environment: absolutePath('/projects/demo'),
      session: { kind, id: own },
      message: 'Frage',
      history: []
    },
    { runId: 'r1', now: 0 },
    new AbortController().signal
  )

/** Ein Gedanke, dessen Turn diese Ereignisse liefert; ein `Error` darunter wirft an seiner Stelle. */
const think = (kind: 'new' | 'resume', ...events: unknown[]) =>
  thinkWith(kind, async function* () {
    for (const event of events) {
      if (event instanceof Error) throw event
      yield event as TurnEvent
    }
  })

describe('Ende eines Gedankens', () => {
  it.each<[string, 'new' | 'resume', unknown[], object]>([
    ['Antwort', 'new', [bound(own), reply], { answer: 'Ja.', session: own }],
    ['der Anbieter vergibt die Kennung', 'new', [bound(other), reply], { answer: 'Ja.', session: other }],
    ['fortgesetzt ohne Meldung der Session', 'resume', [reply], { answer: 'Ja.', session: own }],
    ['Session danach verworfen', 'resume', [bound(own), { ...reply, sessionEnded: true }], { answer: 'Ja.' }],
    ['nichts zu sagen', 'new', [{ kind: 'result', decision: { kind: 'no_reply' } }], { fault: 'invalid-result' }],
    [
      'Freigabe nötig',
      'resume',
      [{ kind: 'permission-required' }, reply],
      { fault: 'permission-required', session: own }
    ],
    ['Session verloren', 'resume', [failure('session-not-found')], { fault: 'session-not-found' }],
    ['abgebrochen', 'resume', [failure('canceled')], { fault: 'canceled', session: own }],
    ['ungültiges Ereignis', 'resume', [{ kind: 'neu' }, reply], { fault: 'invalid-result' }],
    ['ohne Abschluss', 'new', [bound(own)], { fault: 'unclear', session: own }],
    ['Wurf', 'resume', [new Error('weg')], { fault: 'unclear', session: own }]
  ])('%s', async (_name, kind, events, end) => {
    expect(await think(kind, ...events)).toEqual(end)
  })

  it.each(brokenStarts)('%s ist ein unklarer Ausgang, und die Session bleibt (AGENT-36)', async (_name, startTurn) => {
    expect(await thinkWith('resume', startTurn)).toEqual({ fault: 'unclear', session: own })
  })

  it('eine fremde Session beim Fortsetzen ist ein unklarer Ausgang, und die eigene bleibt (REL-11)', async () => {
    expect(await think('resume', bound(other), reply)).toEqual({ fault: 'unclear', session: own })
  })
})
