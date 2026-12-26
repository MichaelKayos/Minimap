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
  expect(first?.history).toEqual({
    from: 0,
    entries: [
      { kind: 'message', role: 'user', text: 'Test' },
      { kind: 'message', role: 'assistant', text: 'Hallo' }
    ],
    turns: [{ at: 2, turn: expect.any(String) }]
  })
  const asked = async (of: string) =>
    (await chat.read(of))?.history?.entries.findLast((entry) => entry.kind === 'message' && entry.role === 'user')
  await (await open('Zwei')).start()
  const rows = await chat.list()
  expect(rows).toHaveLength(2)
  const other = rows.find((row) => row.id !== id)!
  const sequence = first!.sequence
  expect(await Promise.all([chat.send(id, 'Weiter', sequence), chat.send(id, 'Doppelt', sequence)])).toEqual([
    { value: true },
    { reason: 'busy' }
  ])
  expect(await asked(id)).toMatchObject({ text: 'Weiter' })
  expect(await asked(other.id)).toMatchObject({ text: 'Zwei' })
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

it('nennt im Lauf die Dauer und lädt auch im offenen Chat Älteres', async () => {
  const { chat, id } = await share('wait')
  const view = await chat.read(id)
  expect(view?.runMs).toBeGreaterThanOrEqual(0)
  expect(view?.ending).toBeUndefined()
  expect(await chat.earlier(id, 1)).toMatchObject({ from: 0, entries: [{ role: 'user', text: 'Test' }] })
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
  expect(await chat.read(fresh.id)).toMatchObject({ status: 'free', history: { from: 0, entries: [] } })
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

it('nennt einen Entzug, der gilt, aber nicht gespeichert ist, und lässt die Freigabe laufen', async () => {
  const { shares, server } = await shared()
  const device = crypto.randomUUID()
  server.manage.mockResolvedValueOnce({ reason: 'removal-unsaved' })
  expect(await shares.change({ enabled: true, device })).toEqual({ reason: 'removal-unsaved' })
  server.manage.mockResolvedValueOnce({ reason: 'right-unsaved' })
  expect(await shares.change({ enabled: true, device, control: false })).toEqual({ reason: 'right-unsaved' })
  expect(await shares.change({ enabled: true, inspect: true })).toHaveProperty('url')
  expect(await shares.change({ enabled: true, device })).toHaveProperty('url')
  // Ein gescheitertes Erteilen gilt nicht und heißt nicht so.
  server.manage.mockRejectedValueOnce(Error('Datenträger voll'))
  expect(await shares.change({ enabled: true, device, control: true })).toEqual({ reason: 'right-not-granted' })
  server.manage.mockRejectedValueOnce(Error('Fehler im Programm'))
  await expect(shares.change({ enabled: true, device })).rejects.toThrow('Fehler im Programm')
})

it('versucht „Alle Geräte entfernen“ auch nach dem Ende der Freigabe noch einmal, bis es gespeichert ist', async () => {
  const { shares, server } = await shared()
  const steps: string[] = []
  server.dispose.mockImplementation(() => void steps.push('dispose'))
  server.forget.mockImplementation(async () => {
    steps.push('forget')
    server.unsaved.mockReturnValue('removal-unsaved')
    return { reason: 'removal-unsaved' }
  })
  const forget = { enabled: false, forget: true }
  const unsaved = 'removal-unsaved'
  expect(await shares.change(forget)).toEqual({ reason: 'removal-unsaved', unsaved })
  expect(await shares.change({ enabled: true, inspect: true })).toEqual({ reason: 'off', unsaved })
  // Die Einladung endet durch das Entfernen, nicht erst durch das Ausschalten.
  expect(steps).toEqual(['forget', 'dispose'])
  expect(await shares.change(forget)).toEqual({ reason: 'removal-unsaved', unsaved })
  server.forget.mockImplementation(async () => void server.unsaved.mockReturnValue(undefined))
  expect(await shares.change(forget)).toEqual({ reason: 'off' })
  expect(server.forget).toHaveBeenCalledTimes(3)
  await shares.change(forget)
  expect(server.forget).toHaveBeenCalledTimes(3)
})
