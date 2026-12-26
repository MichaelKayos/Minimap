/** Nachrichten, die auf das Ende des Laufs warten (remote-control/64): genau einmal, und nur nach einem Abschluss. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { root, shared, startable } from './computer'

beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
afterEach(() => void vi.useRealTimers())

/** Ein Chat, dessen Auftrag läuft, bei einem Anbieter, der im Lauf nichts annimmt. */
async function running() {
  const provider = fakeNativeProvider('wait')
  provider.capabilities = async () => ({ value: startable })
  const start = vi.spyOn(provider, 'start')
  const parts = await shared({ provider })
  const opened = await parts.open()
  await opened.start()
  const { chat, sessions } = parts
  const id = (await chat.list())[0]!.id
  const found = sessions.find(root, opened.sessionId)
  if ('reason' in found) throw Error(found.reason)
  const item = found.value
  const read = async () => (await chat.read(id))!
  const send = async (text: string, authorized = () => true) =>
    chat.send(id, text, (await read()).sequence, authorized, undefined)
  /** Der laufende Auftrag meldet etwas. */
  const report = (fields: object) => {
    const state = item.snapshot
    if (state.phase !== 'active') throw Error('kein Lauf')
    provider.report(state.sessionId, { runId: state.runId, ...fields })
  }
  const act = async (decision: 'go-on' | 'withdraw', message = '') => {
    const target = { id, sequence: 0 }
    return chat.act(decision === 'go-on' ? { ...target, decision } : { ...target, decision, message }, () => true)
  }
  const prompts = () => start.mock.calls.map(([{ prompt }]) => prompt)
  const settle = () => vi.advanceTimersByTimeAsync(10_000)
  return { ...parts, provider, start, id, item, read, send, report, act, prompts, settle }
}
const texts = ({ waiting }: { waiting?: { messages: { text: string }[] } | undefined }) =>
  waiting?.messages.map(({ text }) => text)

it('hält Nachrichten im Lauf und schickt sie der Reihe nach, je eine nach einem Abschluss', async () => {
  const { send, read, report, prompts, settle } = await running()
  expect(await read()).toMatchObject({ writable: false, queues: true })
  expect(await send('Eins')).toEqual({ value: true })
  expect(await send('Zwei')).toEqual({ value: true })
  expect(texts(await read())).toEqual(['Eins', 'Zwei'])
  expect(prompts()).toHaveLength(1)
  report({ kind: 'completed' })
  await settle()
  expect(prompts().slice(1)).toEqual(['Eins'])
  expect(await read()).toMatchObject({ status: 'running', waiting: { messages: [{ text: 'Zwei' }] } })
  report({ kind: 'completed' })
  await settle()
  expect(prompts().slice(1)).toEqual(['Eins', 'Zwei'])
  report({ kind: 'completed' })
  await settle()
  expect(prompts()).toHaveLength(3)
  expect((await read()).waiting).toBeUndefined()
})

it('geht auch nach einem gescheiterten Werkzeug im Lauf ab', async () => {
  const { send, report, prompts, settle } = await running()
  await send('Eins')
  const tool = {
    actionId: 't',
    action: 'command',
    target: 'npm test',
    status: 'failed',
    exitCode: 1,
    provenance: 'provider'
  }
  report({ kind: 'tool', tool })
  report({ kind: 'completed' })
  await settle()
  expect(prompts().slice(1)).toEqual(['Eins'])
})

it('pausiert nach einem Abbruch und geht erst mit „Fortsetzen“ weiter', async () => {
  const { send, read, report, prompts, settle, act } = await running()
  await send('Eins')
  report({ kind: 'interrupted' })
  await settle()
  expect(await read()).toMatchObject({ status: 'free', waiting: { paused: true, messages: [{ text: 'Eins' }] } })
  expect(prompts()).toHaveLength(1)
  expect(await act('go-on')).toEqual({ value: true })
  await settle()
  expect(prompts().slice(1)).toEqual(['Eins'])
  expect(await act('go-on')).toEqual({ reason: 'changed' })
})

it('pausiert, wenn jemand im Lauf etwas ablehnt', async () => {
  const { send, read, report, prompts, settle } = await running()
  await send('Eins')
  const request = { requestId: 'q', actionId: 'a', subject: 'Weiter?' }
  report({ kind: 'requested', request: { ...request, kind: 'question' } })
  report({ kind: 'resolved', requestId: 'q', actionId: 'a', decision: 'deny' })
  report({ kind: 'completed' })
  await settle()
  expect(prompts()).toHaveLength(1)
  expect((await read()).waiting?.paused).toBe(true)
})

it('lässt sich zurücknehmen, auch die erste von zweien', async () => {
  const { send, read, report, prompts, settle, act } = await running()
  await send('Eins')
  await send('Zwei')
  const [first] = (await read()).waiting!.messages
  expect(await act('withdraw', first!.id)).toEqual({ value: true })
  expect(await act('withdraw', first!.id)).toEqual({ reason: 'changed' })
  expect(texts(await read())).toEqual(['Zwei'])
  report({ kind: 'completed' })
  await settle()
  expect(prompts().slice(1)).toEqual(['Zwei'])
})

it('verfällt mit dem Zugang des Geräts, die eines anderen geht trotzdem ab', async () => {
  const { send, report, prompts, settle } = await running()
  let paired = true
  await send('Entzogen', () => paired)
  await send('Bleibt')
  paired = false
  report({ kind: 'completed' })
  await settle()
  expect(prompts().slice(1)).toEqual(['Bleibt'])
})

it('geht nach dem Ende der Freigabe nicht mehr ab', async () => {
  const { send, report, prompts, settle, shares } = await running()
  await send('Eins')
  await shares.change({ enabled: false })
  report({ kind: 'completed' })
  await settle()
  expect(prompts()).toHaveLength(1)
})

it('bleibt liegen, solange das Projekt zu ist', async () => {
  const { send, report, prompts, settle, windows, read, act } = await running()
  await send('Eins')
  const [a, b] = windows.splice(0, 2)
  report({ kind: 'completed' })
  await settle()
  expect(prompts()).toHaveLength(1)
  windows.unshift(a!, b!)
  expect((await read()).waiting?.paused).toBe(true)
  await act('go-on')
  await settle()
  expect(prompts().slice(1)).toEqual(['Eins'])
})

it('schickt nie von selbst noch einmal, wenn offen ist, ob sie ankam', async () => {
  const { send, report, prompts, settle, start, read } = await running()
  await send('Eins')
  start.mockRejectedValueOnce(new Error('Verbindung weg'))
  report({ kind: 'completed' })
  await settle()
  expect(prompts().slice(1)).toEqual(['Eins'])
  expect((await read()).waiting).toMatchObject({ paused: true, unclear: true })
})

it('meldet dem offenen Chat, wenn etwas wartet, und nimmt höchstens zehn', async () => {
  const { chat, id, send } = await running()
  const changed = vi.fn()
  const watching = chat.watch(id, changed)
  await send('0')
  expect(changed).toHaveBeenCalled()
  for (let n = 1; n < 10; n++) expect(await send(String(n))).toEqual({ value: true })
  expect(await send('10')).toEqual({ reason: 'unsuited' })
  watching.dispose()
})
