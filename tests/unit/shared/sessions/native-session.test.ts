import tools from '@fixtures/native-agent-sessions/tools.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  applyNativeEvent,
  nativeEvent,
  nativeSnapshot,
  nativeStatus,
  type NativeSnapshot
} from '@src/shared/sessions/native-session'

const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const initial = v.parse(nativeSnapshot, {
  sessionId,
  providerId: 'codex',
  accountId: 'local',
  threadId: 'thread',
  sequence: 0,
  lastRun: null,
  phase: 'free'
})
const run = { runId: 'run' }
const first = { requestId: 'a', actionId: 'file' }
const second = { requestId: 'b', actionId: 'question' }
const request = { ...first, kind: 'file', subject: 'patch-target.txt' }

function apply(state: NativeSnapshot, event: object) {
  return applyNativeEvent(state, v.parse(nativeEvent, { sessionId, sequence: state.sequence + 1, ...event }))
}
function step(state: NativeSnapshot, event: object) {
  return v.parse(nativeSnapshot, apply(state, event))
}

const config = { cwd: '/repo', model: 'm', effort: null, profile: 'approval' }
const running = step(initial, { ...run, kind: 'started', config })
const waiting = step(running, { ...run, kind: 'requested', request })

describe('Native Agenten-Session', () => {
  it('hält nur den letzten Kontextstand und verwirft ihn nach Verdichtung oder Modellwechsel', () => {
    const usage = { used: 48000, limit: 128000 }
    const update = { ...run, kind: 'context-usage', usage }
    const measured = step(running, update)
    expect(measured.contextUsage).toEqual(usage)
    expect(step(measured, { ...update, usage: null }).contextUsage).toBeUndefined()
    expect(apply(measured, { ...update, runId: 'other' })).toEqual({ reason: 'wrong-run' })
    const done = step(measured, { ...run, kind: 'completed' })
    expect(done.contextUsage).toEqual(usage)
    const start = { runId: 'again', kind: 'started', config }
    expect(step(done, start).contextUsage).toEqual(usage)
    expect(step(done, { ...start, config: { ...config, model: 'other' } }).contextUsage).toBeUndefined()
    expect(() => apply(measured, { ...update, usage: { used: 1, limit: 0 } })).toThrow()
  })
  it('wartet bis zur letzten aufgelösten Anfrage und bleibt nach dem Turn verfügbar', () => {
    const both = step(waiting, {
      ...run,
      kind: 'requested',
      request: { ...second, kind: 'question', subject: 'Ziel?' }
    })
    const one = step(both, { ...run, kind: 'resolved', decision: 'deny', ...first })
    const none = step(one, { ...run, kind: 'resolved', decision: 'reply', ...second })
    const done = step(none, { ...run, kind: 'completed' })
    expect([initial, running, waiting, both, one, none, done].map(nativeStatus)).toEqual([
      'free',
      'running',
      'needs-you',
      'needs-you',
      'needs-you',
      'running',
      'free'
    ])
    expect(done.lastRun?.config).toEqual(config)
    expect(done.lastRun?.result.kind).toBe('completed')
    expect(step(done, { kind: 'started', config, runId: 'new' }).phase).toBe('active')
  })

  it.each([
    [{ ...run, kind: 'interrupted' }, 'free', 'interrupted'],
    [{ ...run, kind: 'failed', reason: 'signed-out', reusable: false }, 'ended', 'failed'],
    [{ ...run, kind: 'failed', reason: 'offline', reusable: true }, 'free', 'failed'],
    [{ kind: 'connection-lost' }, 'ended', 'unknown'],
    [{ kind: 'closed' }, 'ended', 'unknown']
  ] as const)('ordnet $0.kind bei einer offenen Freigabe zu', (event, status, outcome) => {
    const result = step(waiting, event)
    expect(nativeStatus(result)).toBe(status)
    expect(result.lastRun?.result.kind).toBe(outcome)
    expect(result).not.toHaveProperty('pending')
  })

  it.each([
    [{ ...run, kind: 'completed' }, 'invalid-transition'],
    [{ ...run, kind: 'started', config }, 'invalid-transition'],
    [{ ...run, kind: 'requested', request }, 'wrong-request'],
    [{ ...run, kind: 'resolved', decision: 'deny', ...first, actionId: 'other' }, 'wrong-request'],
    [{ kind: 'interrupted', runId: 'other' }, 'wrong-run'],
    [{ kind: 'closed', sequence: 2 }, 'stale'],
    [{ kind: 'closed', sequence: 4 }, 'gap'],
    [{ kind: 'closed', sessionId: 'fc35975f-ed09-4a90-b2d0-eebf042a757e' }, 'wrong-session']
  ] as const)('verwirft $1 ohne die offene Anfrage zu verlieren', (event, reason) => {
    expect(apply(waiting, event)).toEqual({ reason })
    expect(nativeStatus(waiting)).toBe('needs-you')
  })

  it('schließt eine freie Session und schützt ihren bestätigten Abschluss gegen späte Ereignisse', () => {
    const done = step(running, { ...run, kind: 'completed' })
    const closed = step(done, { kind: 'closed' })
    expect(closed.lastRun).toEqual(done.lastRun)
    expect(apply(closed, { ...run, kind: 'started', config })).toEqual({ reason: 'invalid-transition' })
  })

  it('verwirft fremde Felder, unbekannte Ereignisse, ungültige IDs und doppelte offene Anfragen', () => {
    expect(v.safeParse(nativeSnapshot, { ...initial, token: 'test' }).success).toBe(false)
    expect(v.safeParse(nativeSnapshot, { ...initial, sessionId: 'thread' }).success).toBe(false)
    expect(v.safeParse(nativeSnapshot, { ...waiting, pending: [request, request] }).success).toBe(false)
    expect(v.safeParse(nativeEvent, { sessionId, sequence: 1, kind: 'unknown' }).success).toBe(false)
  })
})

it.each(tools)('bewahrt Herkunft und fehlende Fakten bei $actionId', (tool) => {
  const event = { sessionId, ...run, sequence: 3, kind: 'tool', tool }
  expect(v.parse(nativeEvent, event)).toStrictEqual(event)
  expect(step(waiting, event)).toEqual({ ...waiting, sequence: 3 })
})

it('begrenzt die Ausgabe und übernimmt keine fremden Protokolldaten', () => {
  const event = {
    sessionId,
    ...run,
    sequence: 3,
    kind: 'tool',
    tool: { ...tools[1], output: { text: 'x'.repeat(65537), truncated: false } }
  }
  expect(v.is(nativeEvent, event)).toBe(false)
  const unknown = { ...run, kind: 'unknown-message', interactive: true }
  expect(step(waiting, unknown)).toEqual({ ...waiting, sequence: 3 })
  expect(v.is(nativeEvent, { sessionId, ...unknown, sequence: 3, payload: {} })).toBe(false)
})
