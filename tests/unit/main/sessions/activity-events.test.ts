/**
 * Die Abfrage des Status gibt ihre Änderungen an die Quelle `session-events.ts` (erweiterungen/14, session-ereignisse/01):
 * nicht bei der ersten Abfrage, mit dem Arbeitsordner der Session.
 */
import { resolve } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { watchActivity } from '@src/main/sessions/activity'
import { createSessionEvents } from '@src/main/sessions/session-events'
import { absolutePath } from '@src/shared/brands'
import { recordingEvents } from '@tests/fakes/event-sink'
import { cliCallsOn } from '@tests/fakes/cli-calls'

afterEach(() => vi.useRealTimers())

it('meldet einen neuen Status und das Ende, nicht schon die erste Liste', async () => {
  vi.useFakeTimers()
  const lists = [
    '[{"sessionId":"s1","status":"busy"}]',
    JSON.stringify([
      { sessionId: 's1', status: 'waiting', cwd: resolve('/repo/sub') },
      { sessionId: 's2', status: 'busy' }
    ]),
    '[{"sessionId":"s2","status":"busy"}]'
  ]
  let call = 0
  const runClaude = vi.fn(async () => ({ exitCode: 0, stdout: lists[Math.min(call++, 2)]!, stderr: '' }))
  const events = recordingEvents()
  const environments = vi.fn(() => [{ path: absolutePath(resolve('/repo')), roots: [] }])
  const watch = watchActivity(
    {
      cli: claudeCli(cliCallsOn({ runClaude })),
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() },
      events: createSessionEvents({ sink: events, environments })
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
    [
      'session.status-changed',
      { sessionId: 's1', status: 'needs-you', kind: 'cli', provider: 'claude', environment: resolve('/repo') }
    ],
    ['session.status-changed', { sessionId: 's2', status: 'running', kind: 'cli', provider: 'claude' }],
    ['session.ended', { sessionId: 's1', kind: 'cli', provider: 'claude' }]
  ])
  // Nur s1 hat einen Arbeitsordner; ohne ihn fragt die Quelle nicht nach Umgebungen.
  expect(environments).toHaveBeenCalledTimes(1)
})
