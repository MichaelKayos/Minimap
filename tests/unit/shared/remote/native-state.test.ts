import { parse } from 'valibot'
import { expect, it } from 'vitest'
import { contextOf, endingOf, messageVersion, runningState } from '@src/shared/remote/native-state'
import { nativeSnapshot } from '@src/shared/sessions/native-session'

const running = (shell: boolean) =>
  parse(nativeSnapshot, {
    phase: 'active',
    providerId: 'codex',
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    threadId: 'thread',
    accountId: 'user',
    sequence: 1,
    lastRun: null,
    runId: 'run',
    config: { cwd: '/code', model: 'm', effort: null, profile: 'approval', ...(shell && { shell }) },
    pending: [
      { requestId: 'b', actionId: 'b', kind: 'command', subject: 'npm test' },
      { requestId: 'q', actionId: 'q', kind: 'question', subject: 'Weiter?' }
    ]
  })

it('bietet einen Befehl einmal und für die Session an, wenn der Lauf Befehle darf, eine Frage nie', () => {
  expect(runningState(running(true)).requests).toMatchObject([
    { canApprove: true, forSession: true },
    { canApprove: false, forSession: false }
  ])
  expect(runningState(running(false)).requests?.[0]).toMatchObject({ canApprove: false, forSession: false })
})

it('nennt das Ende eines Auftrags, den Grund nur, wo sich daraus etwas tun lässt', () => {
  const ended = (result: object, phase = 'idle') =>
    endingOf({ phase, lastRun: { runId: 'run', result } } as unknown as Parameters<typeof endingOf>[0])
  expect(ended({ kind: 'completed' })).toBeUndefined()
  expect(ended({ kind: 'interrupted' })).toEqual({ kind: 'interrupted' })
  expect(ended({ kind: 'failed', reason: 'rate-limited' })).toEqual({ kind: 'failed', reason: 'rate-limited' })
  expect(ended({ kind: 'failed', reason: 'invalid-result' })).toEqual({ kind: 'failed' })
  expect(ended({ kind: 'interrupted' }, 'active')).toBeUndefined()
})

// remote-control/56: Sonst käme bei „Alles erlauben“ kaum eine Nachricht vom Handy an.
it('entwertet eine Nachricht nicht mit einer Anfrage, die Minimap selbst beantwortet', () => {
  const requested = (sequence: number, requestId: string, automatic?: true) => ({
    kind: 'requested',
    sequence,
    request: { requestId, automatic }
  })
  const chat = (...events: object[]) =>
    ({ snapshot: running(true), entry: { conversation: { history: [{ events }] } } }) as unknown as Parameters<
      typeof messageVersion
    >[0]
  const started = { kind: 'started', sequence: 1 }
  const own = [requested(2, 'a', true), { kind: 'resolved', sequence: 3, requestId: 'a' }]
  expect(messageVersion(chat(started, ...own))).toBe(1)
  expect(messageVersion(chat(started, ...own, requested(4, 'b')))).toBe(4)
})

// remote-control/60
it('nennt den belegten Kontext, einen Anteil nur aus gemeldeten Werten', () => {
  const usage = { used: 180_000, limit: 200_000, origin: 'reported' as const, model: 'm', current: true }
  const at = (contextUsage: object) => contextOf({ ...running(true), contextUsage } as ReturnType<typeof running>)
  expect(at(usage)).toEqual({ context: { used: 180_000, limit: 200_000, fraction: 0.9, level: 2, current: true } })
  expect(at({ ...usage, current: false }).context).toMatchObject({ fraction: 0.9, level: 0, current: false })
  expect(at({ ...usage, origin: 'estimated' }).context).not.toHaveProperty('fraction')
  expect(contextOf(running(true))).toEqual({})
})
