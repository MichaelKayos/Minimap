import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { waitForEvent, waitForReply } from '@src/main/agent-inbox/wait'
describe('Ereignisgebundene Antwortfrist', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })
  function setup() {
    const connection = new AbortController()
    let wake = () => {}
    const close = vi.fn()
    const check = vi.fn(
      async (): Promise<{ value: { message_id: string } } | { reason: 'revoked' } | undefined> => undefined
    )
    const result = waitForEvent(
      5000,
      connection.signal,
      (listener) => {
        wake = listener
        return close
      },
      check
    )
    return { connection, check, wake, close, result }
  }
  it('liest nur bei Ereignissen und räumt nach Antwort auf', async () => {
    const { check, wake, close, result } = setup()
    await vi.advanceTimersByTimeAsync(4000)
    expect(check).toHaveBeenCalledTimes(1)
    check.mockResolvedValueOnce({ value: { message_id: 'antwort' } })
    wake()
    expect(await result).toEqual({ value: { message_id: 'antwort' } })
    expect(close).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('beendet bei Ablauf, Widerruf und Trennung ohne Polling', async () => {
    const timeout = setup()
    await vi.advanceTimersByTimeAsync(5000)
    expect(await timeout.result).toEqual({ reason: 'expired' })
    expect(timeout.check).toHaveBeenCalledTimes(1)
    const other = setup()
    other.connection.abort()
    expect(await other.result).toEqual({ reason: 'unavailable' })
    const revoked = setup()
    revoked.check.mockResolvedValueOnce({ reason: 'revoked' })
    revoked.wake()
    expect(await revoked.result).toEqual({ reason: 'revoked' })
    for (const test of [timeout, other, revoked]) expect(test.close).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('Antwort auf ein Bündel (agent-inbox/55)', () => {
  const [own, last, answer] = ['eigene', 'letzte', 'antwort']
  function ask(claimed: { bundle?: string; claimId: string }) {
    const message = { from: 'agent:a', to: ['agent:b'], kind: 'question' }
    const thread = {
      id: 'chat',
      participants: ['agent:a', 'agent:b', 'agent:c'],
      messages: [
        { ...message, id: own },
        { ...message, id: last, from: 'agent:c' },
        { id: answer, from: 'agent:b', to: ['agent:c', 'agent:a'], kind: 'response', replyTo: last }
      ]
    }
    const row = { threadId: 'chat', recipient: 'agent:b' }
    const value = [
      { ...row, deliveryId: 'z1', messageId: own, ...claimed },
      { ...row, deliveryId: 'z2', messageId: last, claimId: 'lauf' }
    ]
    const session = {
      actor: 'agent:a',
      grant: { requested: {} },
      peer: {},
      parts: { claims: { list: async () => ({ value }) } },
      scan: { threads: [thread] }
    }
    const args = { parent_id: own, timeout_ms: 1000 }
    return waitForReply(session as unknown as Parameters<typeof waitForReply>[0], args, Date.now())
  }
  it('findet die gemeinsame Antwort an der führenden Nachricht', async () => {
    expect(await ask({ bundle: 'z2', claimId: 'lauf' })).toEqual({ value: { message_id: answer, thread_id: 'chat' } })
  })
  it('hält die Antwort eines anderen Laufs nicht für die eigene', async () => {
    expect(await ask({ bundle: 'z2', claimId: 'früher' })).toEqual({ reason: 'unavailable' })
  })
})
