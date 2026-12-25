import * as v from 'valibot'
import { expect, it, vi } from 'vitest'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { nativeSessionId } from '@src/shared/sessions/native-values'

const session_id = v.parse(nativeSessionId, '88f7d8ac-a8ab-4455-a44c-e763aa8213e5')
const init = {
  type: 'system',
  subtype: 'init',
  session_id,
  tools: ['Read', 'Grep', 'Glob', 'AskUserQuestion'],
  apiKeySource: 'none',
  mcp_servers: []
}
const terminal = { type: 'result', session_id, subtype: 'success', is_error: false, result: 'Fertig' }

const limitEvent = (rate_limit_info: object) => ({ type: 'rate_limit_event', session_id, rate_limit_info })

it('nennt bei einer Ablehnung das Limit mit Zeitpunkt, auch ohne Fensterart und ohne erkennbaren Fehlertext', () => {
  const resetsAt = Math.floor(Date.now() / 1000) + 3600
  const limited = { kind: 'failed', reason: 'rate-limited', reusable: true }
  const ends = (info: object, final: object) => {
    const send = vi.fn()
    const output = readOutput(session_id, send, vi.fn(), {
      profile: 'read-only',
      initialized: vi.fn(),
      control: vi.fn(),
      activity: vi.fn()
    })
    for (const data of [init, limitEvent(info), { ...terminal, ...final }]) output.read(JSON.stringify(data) + '\n')
    // Nur der eine Auftrag: Das Limit schickt nichts erneut.
    expect(send).not.toHaveBeenCalled()
    return output.end({ exitCode: 0, stderr: '' })
  }
  expect(ends({ status: 'rejected', resetsAt }, { is_error: true, result: 'neu' })).toEqual({
    ...limited,
    until: resetsAt * 1000
  })
  expect(ends({ status: 'rejected' }, { is_error: true })).toEqual(limited)
  expect(ends({ status: 'rejected' }, {})).toEqual(limited)
  expect(ends({ status: 'allowed_warning', utilization: 1, resetsAt }, {})).toEqual({ kind: 'completed' })
  expect(ends({ status: 'rejected', isUsingOverage: true }, {})).toEqual({ kind: 'completed' })
  // Nach dem Limit eines Modells gelang der Turn mit einem anderen.
  expect(ends({ status: 'rejected', rateLimitType: 'seven_day_opus' }, {})).toEqual({ kind: 'completed' })
})
