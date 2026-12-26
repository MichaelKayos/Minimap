// Was die Liste der Sessions und die Zahl wartender Pull Requests preisgeben, geprüft am Server mit gültigem Zugang.
import { afterEach, expect, it } from 'vitest'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { pairedDevice } from './paired-device'

const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

it('nennt die offene Anfrage einer Session nur dem Gerät, das sie beantworten darf', async () => {
  const row = {
    id: 's',
    title: 'Export',
    project: 'A',
    provider: 'claude',
    status: 'needs-you',
    kind: 'native'
  } as const
  const asks = { kind: 'command', subject: 'npm test' } as const
  const phone = await pairedDevice(fakeRemoteChat({ list: async () => [{ ...row, asks }] }), cleanups)
  const listed = async () => JSON.parse((await phone.call('/sessions')).data)
  expect(await listed()).toEqual([row])
  await phone.grant({ control: true })
  expect(await listed()).toEqual([{ ...row, asks }])
})

it('verschweigt die Anfrage auch in der Zeile einer Idee, nicht aber, was ihr Entwurf offen lässt', async () => {
  const row = { id: 's', title: 'Export', project: 'A', provider: 'claude', kind: 'native' } as const
  const asks = { kind: 'question', subject: 'Welches Format?' } as const
  const asking = { ...row, status: 'needs-you', asks, idea: { question: 'Welches Format?' } } as const
  const drafted = { ...row, status: 'free', idea: { question: 'Trennzeichen?' } } as const
  const phone = await pairedDevice(fakeRemoteChat({ list: async () => [asking, drafted] }), cleanups)
  expect(JSON.parse((await phone.call('/sessions')).data)).toEqual([{ ...row, status: 'needs-you', idea: {} }, drafted])
})

it('zählt wartende Pull Requests, solange es den Bereich gibt', async () => {
  const chat = fakeRemoteChat()
  let on = true
  chat.pulls.available = () => on
  chat.pulls.waiting = async () => ({ pulls: ['p'], red: [] })
  const phone = await pairedDevice(chat, cleanups)
  expect(await phone.call('/waiting')).toEqual({ status: 200, data: '{"pulls":["p"],"red":[]}' })
  on = false
  expect((await phone.call('/waiting')).status).toBe(404)
})
