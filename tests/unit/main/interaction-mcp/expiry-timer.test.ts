// Zeitgeber des Ablaufs (Q37): Er wartet nur auf offene Fragen. Eine beantwortete Frage nach ihrem
// Ablaufdatum weckt ihn nie; scheitert das Speichern des Ablaufs, versucht er es mit wachsendem
// Abstand bis höchstens einer Minute wieder, statt sich mit 0 ms im Kreis zu drehen.
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from './harness'

const T0 = Date.parse('2026-12-17T10:00:00Z')
const caller = { environmentId: '/projekt', principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const content = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}
const I1 = interactionIdFrom('i1')!
const expiresAt = new Date(T0 + 60_000).toISOString()

afterEach(() => void vi.useRealTimers())

function setup() {
  vi.useFakeTimers({ now: T0 })
  const memory = memoryInteractionStore(() => Date.now())
  let events = 0
  const controller = createStoredController(
    { now: () => Date.now(), newId: () => interactionIdFrom('i1')!, newEventId: () => eventIdFrom(`e${++events}`)! },
    memory.store
  )
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { memory, controller, tool }
}

describe('Zeitgeber des Ablaufs', () => {
  it('eine beantwortete Frage nach ihrem Ablaufdatum stellt keinen Zeitgeber', async () => {
    const { controller, tool } = setup()
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content, expiresAt } })
    const answer = { eventId: 'klick-1', version: 1, kind: 'answer', payload: { layout: 'top' } }
    expect(controller.submit(I1, answer)).toHaveProperty('value')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(controller.book().interactions[I1]?.state).toBe('answered')
    expect(vi.getTimerCount()).toBe(0)
    controller.dispose()
  })

  it('ein scheiterndes Speichern des Ablaufs wartet mit wachsendem Abstand, höchstens eine Minute', async () => {
    const { memory, controller, tool } = setup()
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content, expiresAt } })
    memory.fail(true)
    const commit = vi.spyOn(memory.store, 'commit')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(commit).toHaveBeenCalledTimes(1)
    // Ohne Rückzug wären es in dieser Sekunde Tausende Versuche.
    await vi.advanceTimersByTimeAsync(999)
    expect(commit).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(commit).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(commit).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(commit.mock.calls.length).toBeLessThan(20)
    const before = commit.mock.calls.length
    await vi.advanceTimersByTimeAsync(60_000)
    expect(commit.mock.calls.length - before).toBe(1)
    memory.fail(false)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(controller.book().interactions[I1]?.state).toBe('expired')
    expect(vi.getTimerCount()).toBe(0)
    controller.dispose()
  })
})
