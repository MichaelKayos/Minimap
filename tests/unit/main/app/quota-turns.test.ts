import { expect, it, vi } from 'vitest'
import { quotaAfterRun, quotaAfterTurns, sharedQuota } from '@src/main/app/quota-turns'
import { localEvents } from '@src/main/page/local-events'
import { sid } from '@tests/fakes/session-id'

const work = 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11'
const bound = sid('0c0ffee0-0000-4000-8000-000000000001')
const foreign = sid('0c0ffee0-0000-4000-8000-000000000002')

function setup() {
  const events = localEvents(vi.fn())
  const turnEnded = vi.fn<(id: string) => void>()
  const following = quotaAfterTurns(events, { turnEnded }, (id) => (id === bound ? work : undefined))
  let cursor = 0
  const send = (name: string, payload: object) =>
    events.deliver({ name, payload, cursor: ++cursor, at: 0 } as unknown as Parameters<typeof events.deliver>[0])
  return { turnEnded, following, send }
}

it('liest nach dem Lauf einer nativen Session das Konto, in dem sie lief', () => {
  const { turnEnded, send, following } = setup()
  send('session.run-finished', { sessionId: foreign, kind: 'native', provider: work, result: 'completed' })
  // Derselbe Turn meldet auch den Status; er zählt nur einmal.
  send('session.status-changed', { sessionId: bound, kind: 'native', provider: work, status: 'free' })
  expect(turnEnded.mock.calls).toEqual([[work]])
  following.dispose()
  send('session.run-finished', { sessionId: foreign, kind: 'native', provider: work, result: 'completed' })
  expect(turnEnded).toHaveBeenCalledOnce()
})

it('fragt bei einer Session der CLI nach ihrem Konto, nicht nach dem Anbieter im Ereignis', () => {
  const { turnEnded, send } = setup()
  const cli = { kind: 'cli', provider: 'claude' }
  send('session.status-changed', { ...cli, sessionId: bound, status: 'running' })
  send('session.status-changed', { ...cli, sessionId: bound, status: 'needs-you' })
  send('session.status-changed', { ...cli, sessionId: foreign, status: 'free' })
  expect(turnEnded).not.toHaveBeenCalled()
  send('session.status-changed', { ...cli, sessionId: bound, status: 'free' })
  expect(turnEnded.mock.calls).toEqual([[work]])
})

it('liest nach einem Turn ohne Session im Fenster dessen Konto und meldet das Ende weiter', () => {
  const turnEnded = vi.fn()
  const note = vi.fn()
  const finish = vi.fn()
  const observer = vi.fn(() => finish)
  quotaAfterRun({ turnEnded, note }, observer)('lauf', undefined, work)('ended')
  expect(observer).toHaveBeenCalledWith('lauf', undefined, work)
  expect(finish).toHaveBeenCalledWith('ended', undefined)
  expect(note).not.toHaveBeenCalled()
  expect(turnEnded.mock.calls).toEqual([[work]])
  quotaAfterRun({ turnEnded, note })('lauf')('ended')
  expect(turnEnded).toHaveBeenCalledOnce()
})

it('merkt das Limit, das ein Turn meldete, an seinem Konto (mehrere-konten/10)', () => {
  const calls: unknown[] = []
  const quota = { note: (...args: unknown[]) => calls.push(args), turnEnded: (id: string) => calls.push(id) }
  const limit = { limited: true, until: 5000, at: 1000 }
  quotaAfterRun(quota)('lauf', undefined, work)('ended', limit)
  expect(calls).toEqual([[work, limit], work])
})

it('meldet jedes Lesen den Konten und dem Autopiloten, bis sie sich abmelden (mehrere-konten/10)', () => {
  let read = () => {}
  const quota = sharedQuota({
    onRead(listener) {
      read = listener
      return { dispose: vi.fn() }
    }
  })
  const accounts = vi.fn()
  const autopilot = vi.fn()
  quota.onRead(accounts)
  const listening = quota.onRead(autopilot)
  read()
  listening.dispose()
  read()
  expect([accounts.mock.calls.length, autopilot.mock.calls.length]).toEqual([2, 1])
})
