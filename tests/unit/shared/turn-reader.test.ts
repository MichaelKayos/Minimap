/** Der Leser eines Turns bekommt nur, was den Strom der Ereignisse liefert: ohne Anbieter, Prozess, Uhr und Abbruch (REL-11). */
import { describe, expect, it, vi } from 'vitest'
import type { SessionId } from '@src/shared/brands'
import { readTurn } from '@src/shared/turn-reader'

const own = '00000000-0000-4000-8000-000000000001' as SessionId
const other = '00000000-0000-4000-8000-000000000002' as SessionId
const decision = { kind: 'reply', body: 'Ja.' }

async function* stream(events: readonly unknown[]): AsyncGenerator<unknown> {
  for (const event of events) {
    if (event instanceof Error) throw event
    yield event
  }
}

describe('readTurn', () => {
  it('liest bis zum ersten Ende und nicht weiter', async () => {
    const rest = vi.fn()
    async function* events() {
      yield { kind: 'session-bound', sessionId: other }
      yield { kind: 'text-delta', text: 'J' }
      yield { kind: 'result', decision, sessionEnded: true }
      rest()
    }
    const onText = vi.fn()
    const onSessionBound = vi.fn()
    expect(await readTurn(events, { kind: 'new', id: own }, { onText, onSessionBound })).toEqual({
      end: { decision },
      sessionEnded: true
    })
    expect(onText.mock.calls).toEqual([['J']])
    expect(onSessionBound.mock.calls).toEqual([[other]])
    expect(rest).not.toHaveBeenCalled()
  })

  it.each([
    ['einem ungültigen Ereignis', [{ kind: 'neu' }], 'invalid-result'],
    ['einer fremden Session beim Fortsetzen', [{ kind: 'session-bound', sessionId: other }], 'unclear'],
    ['einem Abriss', [], 'unclear'],
    ['einem Wurf', [new Error('weg')], 'unclear']
  ])('nennt nach %s kein Ende, sondern den Grund', async (_name, events, reason) => {
    expect(await readTurn(() => stream(events), { kind: 'resume', id: own })).toEqual({ reason })
  })
})
