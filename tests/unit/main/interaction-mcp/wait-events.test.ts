// Der Hauptprozess sieht jedes Warten einer Session auf ihre Seite (agent-driven-interactions/22, Q94): `waiting`
// beim Beginn, einmal je Aufruf, `answered`, sobald das Warten dem Agenten ein Ereignis liefert. Besitzer und Seite
// kommen aus Grant und Buch.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createStoredController } from '@src/main/interaction-mcp'
import type { InteractionWait } from '@src/main/ports/interaction-controller'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '@tests/fakes/interaction-store'
import { sessionA } from './harness'

const now = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const content = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'weiter',
    options: [
      { id: 'ja', label: 'Ja' },
      { id: 'nein', label: 'Nein' }
    ]
  }
}
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'r' }

function setup() {
  let events = 0
  const controller = createStoredController(
    { now: () => now, newId: () => I1, newEventId: () => eventIdFrom(`x${++events}`)! },
    memoryInteractionStore(() => now).restart()
  )
  const seen: InteractionWait[] = []
  controller.onWait((wait) => void seen.push(wait))
  const call = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { controller, seen, call }
}

describe('Warten einer Session auf ihre Seite', () => {
  it('meldet den Beginn einmal und die Antwort, mit Besitzer aus dem Grant', async () => {
    vi.useFakeTimers({ now })
    try {
      const { controller, seen, call } = setup()
      await call({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
      const waiting = call({
        tool: 'wait_for_response',
        input: { interactionId: 'i1', afterSequence: 0, waitMs: 30_000 }
      })
      await vi.advanceTimersByTimeAsync(10)
      expect(seen.map((wait) => wait.kind)).toEqual(['waiting'])
      expect(seen[0]).toMatchObject({ caller: { environmentId: ENV, sessionId: sessionA }, interaction: { id: 'i1' } })
      controller.submit(I1, { eventId: 'klick-1', version: 1, kind: 'answer', payload: { weiter: 'ja' } })
      await vi.advanceTimersByTimeAsync(10)
      expect(await waiting).toHaveProperty('value')
      expect(seen.map((wait) => wait.kind)).toEqual(['waiting', 'answered'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('meldet auch das Warten aus `create_interaction` mit `waitMs`', async () => {
    vi.useFakeTimers({ now })
    try {
      const { controller, seen, call } = setup()
      const created = call({ tool: 'create_interaction', input: { requestKey: 'k1', content, waitMs: 30_000 } })
      await vi.advanceTimersByTimeAsync(10)
      expect(seen.map((wait) => wait.kind)).toEqual(['waiting'])
      controller.submit(I1, { eventId: 'klick-1', version: 1, kind: 'answer', payload: { weiter: 'ja' } })
      await vi.advanceTimersByTimeAsync(10)
      await created
      expect(seen.map((wait) => wait.kind)).toEqual(['waiting', 'answered'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('meldet ohne Ereignis und nach Fristende kein `answered`', async () => {
    const { seen, call } = setup()
    await call({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    await call({ tool: 'wait_for_response', input: { interactionId: 'i1', afterSequence: 0, waitMs: 0 } })
    expect(seen.map((wait) => wait.kind)).toEqual([])
  })

  it('holt der Agent die Antwort mit get_response, gilt sie als beantwortet; ohne Ereignis nicht (I4, Q94)', async () => {
    const { controller, seen, call } = setup()
    await call({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    await call({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 0 } })
    expect(seen.map((wait) => wait.kind)).toEqual([])
    controller.submit(I1, { eventId: 'klick-1', version: 1, kind: 'answer', payload: { weiter: 'ja' } })
    await call({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 0, ackThrough: 1 } })
    expect(seen.map((wait) => wait.kind)).toEqual(['answered'])
    expect(seen[0]).toMatchObject({ caller: { environmentId: ENV, sessionId: sessionA }, interaction: { id: 'i1' } })
    // Schon gelesen: Ein weiteres get_response nach dem Cursor liefert nichts und meldet nichts.
    await call({ tool: 'get_response', input: { interactionId: 'i1', afterSequence: 1 } })
    expect(seen).toHaveLength(1)
  })
})
