import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Answer } from '@src/renderer/src/phone/api/client'
import { listSessions, readSession, sendAnswer, sendPrompt } from '@src/renderer/src/phone/api/sessions'

const answers = (answer: Answer) => async () => answer
const message = { request: '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11', text: 'Weiter', images: [], files: [], mentions: [] }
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
  expect(await send({ status: 409, text: '' })).toBe('changed')
  expect(await send({ status: 403, text: '' })).toBe('forbidden')
  expect(await send({ status: 500, text: '' })).toBe('unconfirmed')
  const lost = send({ reason: 'offline' })
  await vi.advanceTimersByTimeAsync(10_000)
  expect(await lost).toBe('unconfirmed')
})

it.each([
  ['closed', 'closed'],
  ['busy', 'busy'],
  ['register', 'register'],
  ['unsuited', 'unsuited'],
  ['command', 'command'],
  ['gone', 'gone'],
  ['changed', 'changed'],
  // Beim Übergeben gescheitert: Ein Teil kann schon am Rechner stehen.
  ['failed', 'unconfirmed'],
  ['unbekannt', 'changed']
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
  // Ohne Pause: Nach dem ersten Abriss fragt es sofort nach (remote-control/380).
  expect(await sendPrompt(send, { id: 'a', sequence: 1 }, message)).toBe('done')
  const order = { id: 'a', sequence: 1, request: message.request, prompt: 'Weiter' }
  const question = { request: message.request }
  expect(sent).toEqual([
    ['/prompt', order],
    ['/outcome', question],
    ['/prompt', order],
    ['/outcome', question]
  ])
})

it('wartet erst, wenn auch die Nachfrage abriss', async () => {
  const replies: Answer[] = [{ reason: 'offline' }, { reason: 'offline' }, { status: 204, text: '' }]
  const send = vi.fn(async () => replies.shift()!)
  const result = sendPrompt(send, { id: 'a', sequence: 1 }, message)
  await vi.advanceTimersByTimeAsync(1_900)
  expect(send).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(100)
  expect(await result).toBe('done')
})

const ask = { id: 'a', sequence: 1, runId: 'r', requestId: 'f', actionId: 'a', decision: 'approve' } as const
const offline: Answer = { reason: 'offline' }
it.each<[string, Answer[], string]>([
  ['angenommen', [offline, { status: 204, text: '' }], 'done'],
  ['Die erste kam schon an', [offline, { status: 409, text: '{"reason":"changed"}' }], 'unconfirmed'],
  ['Der Rechner ist weg', [offline, offline], 'offline'],
  ['abgelehnt', [{ status: 409, text: '{"reason":"changed"}' }], 'changed']
])('schickt eine abgerissene Antwort auf eine Anfrage genau einmal wieder: %s', async (_name, replies, result) => {
  const send = vi.fn(async (_path: string, _body?: unknown) => replies.shift()!)
  const expected = replies.length
  expect(await sendAnswer(send, ask)).toBe(result)
  expect(send).toHaveBeenCalledTimes(expected)
  for (const [, body] of send.mock.calls) expect(body).toBe(ask)
})

it('wiederholt „Alles erlauben“ nicht: Es gilt mehr als einer Anfrage', async () => {
  const send = vi.fn(async () => offline)
  expect(await sendAnswer(send, { id: 'a', sequence: 1, decision: 'allow-all', on: true })).toBe('offline')
  expect(send).toHaveBeenCalledOnce()
})
