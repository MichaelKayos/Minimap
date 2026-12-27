/** Die laufende Freigabe: ihr Beginn und Ende, Eingaben an native Chats und die Verwaltung der Geräte. */
import { it, expect, vi } from 'vitest'
import { shared, shareable } from './computer'

/** Eine laufende Freigabe und ein Chat in `/root` mit einem Auftrag. */
async function share(mode: 'complete' | 'question' | 'wait' = 'complete') {
  const parts = await shared({ mode })
  await (await parts.open()).start()
  const rows = await parts.chat.list()
  expect(rows).toHaveLength(1)
  return { ...parts, id: rows[0]!.id }
}

it('trennt Nachrichten auch bei gleichem Stand und nimmt nach dem Ende nichts mehr an', async () => {
  const { chat, id, server, open, shares } = await share()
  const first = await chat.read(id)
  expect(first?.turns).toEqual([{ prompt: 'Test', answer: 'Hallo' }])
  await (await open('Zwei')).start()
  const rows = await chat.list()
  expect(rows).toHaveLength(2)
  const other = rows.find((row) => row.id !== id)!
  const sequence = first!.sequence
  expect(await Promise.all([chat.send(id, 'Weiter', sequence), chat.send(id, 'Doppelt', sequence)])).toEqual([
    { value: true },
    { reason: 'busy' }
  ])
  expect((await chat.read(id))?.turns.at(-1)?.prompt).toBe('Weiter')
  expect((await chat.read(other.id))?.turns.at(-1)?.prompt).toBe('Zwei')
  expect(await chat.send('fremd', 'Nein', 0)).toEqual({ reason: 'gone' })
  await shares.change({ enabled: false })
  expect(server.dispose).toHaveBeenCalledOnce()
  expect(await chat.read(id)).toBeUndefined()
})

it('sperrt geschlossene Projekte sofort, zeigt sie nur noch lesbar und lässt Rückfragen am Rechner', async () => {
  const { chat, id, windows } = await share('question')
  const state = await chat.read(id)
  expect(state).toMatchObject({ status: 'needs-you', writable: false })
  expect(await chat.send(id, 'Weiter', state!.sequence)).toEqual({ reason: 'unsuited' })
  windows.splice(0, 2)
  expect(await chat.send(id, 'Weiter', state!.sequence)).toEqual({ reason: 'closed' })
  const closed = await chat.read(id)
  expect(closed).toMatchObject({ status: 'needs-you', writable: false, closed: true })
  expect(closed?.requests).toBeUndefined()
  expect(closed?.runId).toBeUndefined()
  expect(await chat.list()).toMatchObject([{ id, closed: true, status: 'needs-you' }])
})

it('reicht eine Nachricht an den laufenden Auftrag weiter, ohne ihn neu zu starten', async () => {
  const { chat, id, provider } = await share('wait')
  const steer = vi.fn(async () => ({ value: true as const }))
  provider.steer = steer
  const state = await chat.read(id)
  expect(state).toMatchObject({ status: 'running', writable: true })
  expect(await chat.send(id, 'Zusatz', state!.sequence)).toEqual({ value: true })
  expect(steer).toHaveBeenCalledWith(expect.objectContaining({ text: 'Zusatz' }))
})

it('bindet Antworten an Gerät, Lauf, Anfrage und Aktion und meldet den Abschluss', async () => {
  const { chat, id } = await share('question')
  const state = await chat.read(id)
  const request = state!.requests![0]!
  const { requestId, actionId, runId } = request
  const answer = { id, requestId, actionId, runId, sequence: state!.sequence, decision: 'reply' as const, text: 'Ja' }
  const changed = vi.fn()
  const watch = chat.watch(id, changed)
  try {
    expect(await chat.act(answer, () => false)).toEqual({ reason: 'gone' })
    expect(await chat.act({ ...answer, actionId: 'anders' }, () => true)).toEqual({ reason: 'changed' })
    expect(await chat.act({ ...answer, decision: 'approve' }, () => true)).toEqual({ reason: 'failed' })
    expect(await chat.act(answer, () => true)).toEqual({ value: true })
    expect(changed).toHaveBeenCalled()
    expect(await chat.act(answer, () => true)).toEqual({ reason: 'changed' })
  } finally {
    watch.dispose()
  }
})

it('verwaltet Geräte und liest auch einen neuen Chat ohne bisherigen Auftrag', async () => {
  const { chat, shares, open, server, id } = await share()
  const { invite, manage } = server
  const device = crypto.randomUUID()
  await shares.change({ enabled: true, invite: true })
  await shares.change({ enabled: true, device, control: true })
  expect(invite).toHaveBeenCalledOnce()
  expect(manage).toHaveBeenLastCalledWith(device, { control: true })
  await shares.change({ enabled: true, device, start: false })
  expect(manage).toHaveBeenLastCalledWith(device, { start: false })
  await shares.change({ enabled: true, device })
  expect(manage).toHaveBeenLastCalledWith(device, undefined)
  await open()
  const fresh = (await chat.list()).find((row) => row.id !== id)!
  expect(await chat.read(fresh.id)).toMatchObject({ status: 'free', turns: [] })
})

it('beobachtet die Sessions von der Freigabe bis zu ihrem Ende, auch wenn sie nicht gelingt', async () => {
  const { host, shares, sources } = shareable()
  const ended = vi.fn()
  const keepWatching = vi.fn(() => ({ dispose: ended }))
  sources.list.keepWatching = keepWatching
  await shares.change({ enabled: true, inspect: true })
  expect(keepWatching).not.toHaveBeenCalled()
  await shares.change({ enabled: true })
  await shares.change({ enabled: true })
  expect(keepWatching).toHaveBeenCalledOnce()
  expect(ended).not.toHaveBeenCalled()
  await shares.change({ enabled: false })
  expect(ended).toHaveBeenCalledOnce()
  host.mockResolvedValueOnce({ reason: 'network' })
  await shares.change({ enabled: true })
  expect(keepWatching).toHaveBeenCalledTimes(2)
  expect(ended).toHaveBeenCalledTimes(2)
})
