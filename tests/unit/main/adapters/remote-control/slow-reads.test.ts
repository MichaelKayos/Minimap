/** Was am Rechner lange dauert, reißt die Verbindung nicht ab und wird nur einmal gelesen (remote-control/373). */
import { afterEach, expect, it, vi } from 'vitest'
import type { RemoteView } from '@src/shared/remote'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { deferred } from '@tests/support/deferred'
import { pairedDevice } from './paired-device'

const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

const ID = '9184a7c7-d9cb-46ff-9dad-0e825ae89725'

it('sagt bei Liste, Chat und Älterem, dass es noch dauert, und gibt der Nachfrage dieselbe Antwort', async () => {
  const chat = fakeRemoteChat()
  const [rows, view, earlier] = [deferred<[]>(), deferred<undefined>(), deferred<undefined>()]
  chat.list = vi.fn(() => rows.promise)
  chat.read = vi.fn(() => view.promise)
  chat.earlier = vi.fn(() => earlier.promise)
  const phone = await pairedDevice(chat, cleanups, {}, 1)
  const paths = ['/sessions', `/chat/${ID}`, `/history/${ID}/4`]
  for (const path of paths) expect((await phone.call(path)).status, path).toBe(202)
  rows.resolve([])
  view.resolve(undefined)
  earlier.resolve(undefined)
  expect(await phone.call(paths[0]!)).toEqual({ status: 200, data: '[]' })
  for (const path of paths.slice(1)) expect((await phone.call(path)).status, path).toBe(404)
  for (const work of [chat.list, chat.read, chat.earlier]) expect(work).toHaveBeenCalledTimes(1)
})

it('liest danach wieder neu', async () => {
  const chat = fakeRemoteChat()
  chat.list = vi.fn(async () => [])
  const phone = await pairedDevice(chat, cleanups)
  await phone.call('/sessions')
  await phone.call('/sessions')
  expect(chat.list).toHaveBeenCalledTimes(2)
})

it('zeigt beim Abholen nur, was das Gerät dann noch sehen darf', async () => {
  const chat = fakeRemoteChat()
  const read = deferred<RemoteView>()
  chat.read = vi.fn(() => read.promise)
  const phone = await pairedDevice(chat, cleanups, { control: true }, 1)
  expect((await phone.call(`/chat/${ID}`)).status).toBe(202)
  read.resolve({
    ...{ id: ID, title: 'Chat', project: 'minimap', status: 'needs-you', sequence: 1, runId: 'lauf' },
    requests: [{ runId: 'lauf', requestId: 'a', actionId: 'b', kind: 'command', text: 'rm -r geheim' }]
  } as never)
  await phone.grant({ control: false })
  const answer = await phone.call(`/chat/${ID}`)
  expect(answer.status).toBe(200)
  expect(answer.data).not.toContain('geheim')
})

it('gibt nach einem Entzug keine schon fertige Liste heraus, sondern liest neu (398)', async () => {
  const chat = fakeRemoteChat()
  const before = deferred<never>()
  const row = (title: string) => [{ id: ID, title }] as never
  chat.list = vi.fn<typeof chat.list>(async () => row('danach')).mockImplementationOnce(() => before.promise)
  const phone = await pairedDevice(chat, cleanups, { control: true }, 20)
  expect((await phone.call('/sessions')).status).toBe(202)
  before.resolve(row('davor'))
  await phone.grant({ control: false })
  const answer = await phone.call('/sessions')
  expect(answer.status).toBe(200)
  expect(answer.data).toContain('danach')
  expect(answer.data).not.toContain('davor')
})

it('verwirft, was beim Entzug gerade gelesen wird (398)', async () => {
  const chat = fakeRemoteChat()
  const [begun, rows] = [deferred<void>(), deferred<never>()]
  chat.list = vi.fn<typeof chat.list>(() => (begun.resolve(), rows.promise))
  const phone = await pairedDevice(chat, cleanups, { control: true }, 5_000)
  const asked = phone.call('/sessions')
  await begun.promise
  await phone.grant({ control: false })
  rows.resolve([{ id: ID, title: 'davor' }] as never)
  expect(await asked).toMatchObject({ status: 202, data: '' })
})

it('gibt nach dem Schließen eines Projekts nichts schon Fertiges daraus heraus (398)', async () => {
  const chat = fakeRemoteChat()
  let projects = [{ id: ID, name: 'minimap' }]
  chat.projects.list = () => projects as never
  const before = deferred<never>()
  chat.list = vi.fn<typeof chat.list>(async () => []).mockImplementationOnce(() => before.promise)
  const phone = await pairedDevice(chat, cleanups, {}, 20)
  expect((await phone.call('/sessions')).status).toBe(202)
  before.resolve([{ id: ID, title: 'davor' }] as never)
  projects = []
  expect(await phone.call('/sessions')).toEqual({ status: 200, data: '[]' })
})
