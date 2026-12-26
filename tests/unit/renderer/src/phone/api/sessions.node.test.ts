import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Answer } from '@src/renderer/src/phone/api/client'
import { listSessions, readSession, sendPrompt } from '@src/renderer/src/phone/api/sessions'

const answers = (answer: Answer) => async () => answer
const message = { request: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11', text: 'Weiter', images: [], files: [] }
beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())
const row = { id: 'a', title: 'T', project: 'P', provider: 'codex', status: 'free', kind: 'native' }

it('liest die Liste durch das Schema und lässt fremde Felder fallen', async () => {
  const text = JSON.stringify([{ ...row, geheim: 1 }])
  expect(await listSessions(answers({ status: 200, text }))).toEqual([row])
})

it('nennt, warum nichts gelesen ist', async () => {
  expect(await listSessions(answers({ status: 200, text: '[{"id":1}]' }))).toEqual({ reason: 'failed' })
  expect(await listSessions(answers({ status: 200, text: 'kein JSON' }))).toEqual({ reason: 'failed' })
  expect(await readSession(answers({ status: 404, text: '' }), 'a')).toEqual({ reason: 'gone' })
  expect(await readSession(answers({ reason: 'offline' }), 'a')).toEqual({ reason: 'offline' })
})

it('unterscheidet angekommen, veraltet und unbestätigt', async () => {
  const send = (answer: Answer) => sendPrompt(answers(answer), { id: 'a', sequence: 1 }, message)
  expect(await send({ status: 204, text: '' })).toBe('done')
  expect(await send({ status: 409, text: '' })).toBe('stale')
  expect(await send({ status: 403, text: '' })).toBe('stale')
  expect(await send({ status: 500, text: '' })).toBe('unconfirmed')
  const lost = send({ reason: 'offline' })
  await vi.advanceTimersByTimeAsync(10_000)
  expect(await lost).toBe('unconfirmed')
})

it.each([
  ['closed', 'closed'],
  ['busy', 'busy'],
  ['unsuited', 'unsuited'],
  ['command', 'command'],
  ['gone', 'stale'],
  ['changed', 'stale'],
  // Beim Übergeben gescheitert: Ein Teil kann schon am Rechner stehen.
  ['failed', 'unconfirmed'],
  ['unbekannt', 'stale']
])('macht aus dem Grund „%s“ des Rechners „%s“', async (reason, delivery) => {
  const answer = { status: 409, text: JSON.stringify({ reason }) }
  expect(await sendPrompt(answers(answer), { id: 'a', sequence: 1 }, message)).toBe(delivery)
})

it('fragt nach einem Abriss nur nach der Kennung und schickt die Nachricht erneut, wenn der Rechner sie nicht kennt', async () => {
  const sent: [string, unknown][] = []
  const replies: Answer[] = [
    { reason: 'offline' },
    { status: 404, text: '' },
    { status: 202, text: '' },
    { status: 204, text: '' }
  ]
  const send = async (path: string, body?: unknown) => {
    sent.push([path, body])
    return replies.shift()!
  }
  const result = sendPrompt(send, { id: 'a', sequence: 1 }, message)
  await vi.advanceTimersByTimeAsync(2_000)
  expect(await result).toBe('done')
  const order = { id: 'a', sequence: 1, request: message.request, prompt: 'Weiter' }
  const question = { request: message.request }
  expect(sent).toEqual([
    ['/prompt', order],
    ['/outcome', question],
    ['/prompt', order],
    ['/outcome', question]
  ])
})
