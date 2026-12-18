/** `session.status-changed` und `session.ended` entstehen in der Abfrage des Status (erweiterungen/14). */
import { afterEach, expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { watchActivity } from '@src/main/sessions/activity'
import { recordingEvents } from '@tests/fakes/event-sink'

afterEach(() => vi.useRealTimers())

it('meldet einen neuen Status und das Ende, nicht schon die erste Liste', async () => {
  vi.useFakeTimers()
  const lists = [
    '[{"sessionId":"s1","status":"busy"}]',
    '[{"sessionId":"s1","status":"waiting"},{"sessionId":"s2","status":"busy"}]',
    '[{"sessionId":"s2","status":"busy"}]'
  ]
  let call = 0
  const runClaude = vi.fn(async () => ({ exitCode: 0, stdout: lists[Math.min(call++, 2)]!, stderr: '' }))
  const events = recordingEvents()
  const watch = watchActivity(
    {
      cli: claudeCli({ runClaude }),
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() },
      events
    },
    () => true,
    vi.fn(),
    () => false,
    () => false
  )

  await vi.advanceTimersByTimeAsync(0)
  expect(events.events).toEqual([])
  await vi.advanceTimersByTimeAsync(2_000)
  await vi.advanceTimersByTimeAsync(2_000)
  watch.dispose()

  expect(events.events.map(({ name, payload }) => [name, payload])).toEqual([
    ['session.status-changed', { sessionId: 's1', status: 'needs-you' }],
    ['session.status-changed', { sessionId: 's2', status: 'running' }],
    ['session.ended', { sessionId: 's1' }]
  ])
})
