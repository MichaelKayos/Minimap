import { expect, it } from 'vitest'
import type { Answer } from '@src/renderer/src/phone/api/client'
import { listSessions, readSession, sendPrompt } from '@src/renderer/src/phone/api/sessions'

const answers = (answer: Answer) => async () => answer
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
  const send = (answer: Answer) => sendPrompt(answers(answer), { id: 'a', sequence: 1 }, 'Weiter')
  expect(await send({ status: 204, text: '' })).toBe('done')
  expect(await send({ status: 409, text: '' })).toBe('stale')
  expect(await send({ status: 403, text: '' })).toBe('stale')
  expect(await send({ status: 500, text: '' })).toBe('unconfirmed')
  expect(await send({ reason: 'offline' })).toBe('offline')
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
  expect(await sendPrompt(answers(answer), { id: 'a', sequence: 1 }, 'Weiter')).toBe(delivery)
})
