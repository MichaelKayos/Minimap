/**
 * Jede gemerkte Erlaubnis kennt das Gerät, das sie gab (remote-control/368). Verliert es sein Recht oder wird es entfernt,
 * nennt der Rechner die Chats, in denen sie noch gilt, und nimmt sie auf Wunsch zurück.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { root, shared, startable } from './computer'
import { nativeComputer } from './native-computer'
import { running } from './waiting-chat'

beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
afterEach(() => void vi.useRealTimers())

type Shares = Awaited<ReturnType<typeof shared>>['shares']

/** Ein laufender Chat und was die Geräteansicht über seine Erlaubnisse sagt. */
async function chat() {
  const run = await running({}, { profile: 'approval' })
  const { shares, stock, item, id } = run
  const [device] = stock.devices.list()
  const change = (settings: Partial<Parameters<Shares['change']>[0]>) =>
    shares.change({ enabled: true, inspect: true, ...settings })
  const set = (settings: object) => change({ inspect: false, device: device!.id, ...settings })
  const allowAll = () => run.chat.act({ id, sequence: 0, decision: 'allow-all', on: true }, () => true)
  const named = { session: item.snapshot.sessionId, title: 'Test', project: 'root' }
  return { ...run, device: device!, change, set, allowAll, named }
}

it('nennt den Chat, sobald ein nötiges Recht fehlt, und nicht mehr, wenn es wieder da ist', async () => {
  const { allowAll, item, device, change, set, named } = await chat()
  expect(await allowAll()).toEqual({ value: true })
  expect(item.grants()).toEqual([{ kind: 'all', by: device.id }])
  expect((await change({})).left).toBeUndefined()
  for (const right of ['control', 'start']) {
    expect((await set({ [right]: false })).left).toEqual([{ ...named, device: 'iPhone' }])
    expect((await set({ [right]: true })).left).toBeUndefined()
  }
})

it('nennt ihn auch nach dem Entfernen des Geräts und bei ausgeschalteter Freigabe und nimmt alles zurück', async () => {
  const { allowAll, item, change, set, named, shares } = await chat()
  await allowAll()
  expect((await set({})).left).toEqual([named])
  expect((await shares.change({ enabled: false })).left).toEqual([named])
  const done = await change({ inspect: false, enabled: false, takeBack: named.session })
  expect(done.left).toBeUndefined()
  expect(item.grants()).toEqual([])
  expect(item.entry).not.toHaveProperty('allowedBy')
})

it('kennt das Gerät auch bei „Für diesen Chat erlauben“; dafür genügt das Recht für Freigaben', async () => {
  const { chat: phone, id, item, report, read, device, set, named } = await chat()
  report({
    kind: 'requested',
    request: { requestId: 'r', actionId: 'r', kind: 'tool', tool: 'suche', subject: 'Suche' }
  })
  const { sequence, runId } = await read()
  const answer = { id, sequence, runId: runId!, requestId: 'r', actionId: 'r', decision: 'approve-session' as const }
  expect(await phone.act(answer, () => true)).toEqual({ value: true })
  report({ kind: 'resolved', requestId: 'r', actionId: 'r', decision: 'approve' })
  expect(item.grants()).toEqual([{ kind: 'tool', name: 'suche', by: device.id }])
  expect((await set({ start: false })).left).toBeUndefined()
  expect((await set({ control: false })).left).toEqual([{ ...named, device: 'iPhone' }])
})

it('nimmt auch zurück, was ein noch laufendes Werkzeug sonst wieder erlaubte', async () => {
  const { allowAll, item, report, settle } = await chat()
  await allowAll()
  report({
    kind: 'requested',
    request: { requestId: 'r', actionId: 'r', kind: 'tool', tool: 'suche', subject: 'Suche' }
  })
  await settle()
  item.allowAll(false)
  report({ kind: 'resolved', requestId: 'r', actionId: 'r', decision: 'approve' })
  expect(item.grants()).toEqual([])
})

it('nennt keine Erlaubnis vom Rechner', async () => {
  const { item, set } = await chat()
  item.allowAll(true)
  expect(item.grants()).toEqual([{ kind: 'all' }])
  expect((await set({ control: false })).left).toBeUndefined()
})

it('weiß es nach einem Neustart noch, auch von einem Start mit „Alles erlauben“', async () => {
  const data = nativeAppData()
  const parts = await shared({ data })
  parts.provider.capabilities = async () => ({ value: startable })
  const { chat: phone, stock, sessions } = parts
  const started = await phone.starts.start(
    {
      ...{ request: crypto.randomUUID(), project: (await phone.starts.projects())[0]!.id, provider: 'fake' },
      ...{ model: 'm', effort: null, profile: 'allow-all', folder: 'main', prompt: 'Baue den Export' }
    },
    () => true
  )
  expect(started).not.toHaveProperty('reason')
  const [before] = sessions.allowing()
  const by = stock.devices.list()[0]!.id
  expect(before!.grants()).toEqual([{ kind: 'all', by }])
  const again = nativeComputer({ data }).sessions.find(root, before!.snapshot.sessionId)
  if ('reason' in again) throw Error(again.reason)
  expect(again.value.grants()).toEqual([{ kind: 'all', by }])
})

it('steht bei dem, der zuletzt bestätigt: einem zweiten Gerät oder dem Rechner (398)', async () => {
  const { allowAll, item, device, set, named } = await chat()
  await allowAll()
  expect(item.allowAll(true, 'zweites')).toEqual({ value: true })
  expect(item.grants()).toEqual([{ kind: 'all', by: 'zweites' }])
  // Das erste verliert sein Recht: Die Erlaubnis nennt das zweite, das es nicht gibt.
  expect((await set({ control: false })).left).toEqual([named])
  await set({ control: true })
  await allowAll()
  expect(item.grants()).toEqual([{ kind: 'all', by: device.id }])
  item.allowAll(true)
  expect(item.grants()).toEqual([{ kind: 'all' }])
  expect((await set({ control: false })).left).toBeUndefined()
})
