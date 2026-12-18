import { afterEach, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { accountId, actionId, nativeRequestId as requestId, threadId } from '@src/shared/sessions/native-values'
import { absolutePath } from '@src/shared/brands'
import { createNativeSessions } from '@src/main/sessions'
import { createSessionOwnership } from '@src/main/providers'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { nativeAppData } from '@tests/fakes/native-app-data'

const root = absolutePath('/a')
async function setup(mode: 'wait' | 'complete' = 'wait', allows?: () => boolean) {
  const data = nativeAppData()
  const provider = fakeNativeProvider(mode)
  const source = vi.spyOn(provider, 'open')
  const folders = fakeNativeFolders()
  const readText = vi.fn(async () => ({ text: 'alt', version: '1' }))
  const ownership = createSessionOwnership()
  const registry = createNativeSessions(data, provider, folders, { readText }, allows, ownership)
  const opened = await registry.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = registry.find(root, sessionId)
  const emit = source.mock.calls[0]?.[1]
  if ('reason' in found || !emit) throw Error('Quelle fehlt')
  const item = found.value
  const start = vi.spyOn(provider, 'start')
  const draft = {
    commandId: 'one',
    sessionId,
    prompt: 'Test',
    references: [],
    options: { profile: 'read-only' as const, effort: null, model: 'm' }
  }
  const send = async () => {
    await item.start(draft)
    if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    return item.snapshot.runId
  }
  return { provider, registry, item, sessionId, draft, data, send, start, emit, folders, readText, ownership }
}
afterEach(() => vi.useRealTimers())

it('prüft vor dem Öffnen nach der Verbindungsprobe erneut, ob der Anbieter noch aktiv ist', async () => {
  const provider = fakeNativeProvider()
  let active = true
  const connection = provider.connection.bind(provider)
  provider.connection = async () => {
    const state = await connection()
    active = false
    return state
  }
  const open = vi.spyOn(provider, 'open')
  const sessions = createNativeSessions(nativeAppData(), provider, fakeNativeFolders(), undefined, () => active)
  expect(await sessions.open(root)).toEqual({ reason: 'permission-required' })
  expect(open).not.toHaveBeenCalled()
  sessions.dispose()
})

it('lässt dieselbe UUID nur lesen, bis der Anbieter die alte Bindung freigibt', async () => {
  const { item, data, sessionId, ownership } = await setup()
  const other = fakeNativeProvider()
  const resume = vi.spyOn(other, 'resume')
  const second = createNativeSessions(data, other, fakeNativeFolders(), undefined, undefined, ownership).find(
    root,
    sessionId
  )
  if ('reason' in second) throw Error(second.reason)
  expect(await second.value.resume()).toEqual({ reason: 'busy' })
  expect(resume).not.toHaveBeenCalled()
  expect(await item.close()).toEqual({ value: true })
  expect(await second.value.resume()).toHaveProperty('value')
  expect(resume).toHaveBeenCalledOnce()
})

it('behält nach unbestätigtem Verbindungsverlust die Schreibsperre', async () => {
  const { ownership, emit, sessionId, send, item } = await setup()
  await send()
  item.subscribe(() => {}).dispose()
  emit({ kind: 'connection-lost', sessionId, sequence: 3 })
  expect(ownership.reserve(sessionId)).toBeUndefined()
})

it('prüft vor dem Senden und Wiederverbinden das gebundene Konto erneut', async () => {
  const { provider, item, draft, start, send, emit, sessionId } = await setup()
  const changed = { state: 'ready', subscription: true, accountId: parse(accountId, 'another') } as const
  const access = vi.spyOn(provider, 'connection').mockResolvedValueOnce(changed)
  expect(await item.start(draft)).toEqual({ reason: 'wrong-account' })
  expect(start).not.toHaveBeenCalled()
  await send()
  access.mockResolvedValue(changed)
  provider.recover = vi.fn()
  emit({ kind: 'connection-lost', sessionId, sequence: 3 })
  await vi.waitFor(() => expect(item.snapshot.phase).not.toBe('active'))
  expect(provider.recover).not.toHaveBeenCalled()
})

it('verweigert einen Leseauftrag ohne bestätigte Sandbox', async () => {
  const { provider, item, draft, start } = await setup()
  vi.spyOn(provider, 'capabilities').mockResolvedValue({
    value: {
      version: '1',
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      profiles: ['read-only'],
      features: { stream: 'confirmed', sandbox: 'unconfirmed' }
    }
  })
  expect(await item.start(draft)).toEqual({ reason: 'unsupported' })
  expect(start).not.toHaveBeenCalled()
})

it('erlaubt ohne Sandbox nur den ausdrücklich werkzeuglosen Lesemodus', async () => {
  const { item, draft, provider, start } = await setup()
  provider.capabilities = async () => ({
    value: {
      version: '1',
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      profiles: ['workspace', 'read-only'],
      features: { stream: 'confirmed', 'no-tools': 'confirmed', 'workspace-write': 'confirmed' }
    }
  })
  expect(await item.start({ ...draft, options: { ...draft.options, profile: 'workspace' } })).toEqual({
    reason: 'unsupported'
  })
  expect(start).not.toHaveBeenCalled()
  expect(await item.start(draft)).toHaveProperty('value')
})

it('verweigert Shell-Rechte ohne bestätigte Befehlsfreigabe vor dem Versand', async () => {
  const { item, draft, start } = await setup()
  for (const profile of ['read-only', 'approval', 'workspace'] as const) {
    expect(await item.start({ ...draft, options: { ...draft.options, profile, shell: true } })).toEqual({
      reason: 'unsupported'
    })
  }
  expect(start).not.toHaveBeenCalled()
})

it('reserviert den Arbeitsordner nur bei bestätigtem Schreibprofil', async () => {
  const { item, draft, provider, folders, start } = await setup()
  const claim = vi.spyOn(folders, 'claim')
  const write = { ...draft, options: { ...draft.options, profile: 'workspace' as const } }
  expect(await item.start(write)).toEqual({ reason: 'unsupported' })
  expect(start).not.toHaveBeenCalled()
  provider.capabilities = async () => ({
    value: {
      version: '1',
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      profiles: ['workspace', 'read-only'],
      features: { stream: 'confirmed', sandbox: 'confirmed', 'workspace-write': 'confirmed' }
    }
  })
  expect(await item.start(write)).toHaveProperty('value')
  expect(claim).toHaveBeenCalledWith(root, 'root', true)
})

it('bindet Folgeaufträge an einen konkreten Abschluss und blockiert die Wiederholung im zweiten Fenster', async () => {
  const { item, draft, start } = await setup('complete')
  await item.start(draft)
  const runId = item.snapshot.lastRun!.runId
  const after = { runId, sequence: item.snapshot.sequence }
  const next = { ...draft, commandId: 'two', after }
  expect(await item.start({ ...next, expectedSequence: after.sequence - 1 })).toEqual({ reason: 'busy' })
  expect(await item.start({ ...next, options: { ...draft.options, profile: 'workspace' } })).toEqual({
    reason: 'unsupported'
  })
  expect(await item.start({ ...next, after: { runId, sequence: 1 } })).toEqual({ reason: 'wrong-run' })
  expect(await item.start(next)).toHaveProperty('value')
  expect(await item.start({ ...next, expectedSequence: after.sequence })).toHaveProperty('value')
  expect(await item.start({ ...next, commandId: 'three' })).toHaveProperty('reason')
  expect(start).toHaveBeenCalledTimes(2)
})

async function fileApproval(deadline?: number, allows?: () => boolean) {
  const { provider, item, sessionId, draft, emit, folders, readText } = await setup('wait', allows)
  provider.capabilities = async () => ({
    value: {
      version: '1',
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      profiles: ['approval'],
      features: {
        stream: 'confirmed',
        sandbox: 'confirmed',
        'file-approval': 'confirmed',
        'command-approval': 'confirmed'
      }
    }
  })
  await item.start({ ...draft, options: { ...draft.options, profile: 'approval' } })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const run = { sessionId, runId: item.snapshot.runId }
  const request = { requestId: parse(requestId, 'q'), actionId: parse(actionId, 'a'), subject: 'src/a.ts' }
  emit({
    ...run,
    sequence: 3,
    kind: 'tool',
    tool: {
      actionId: request.actionId,
      action: 'file',
      target: request.subject,
      status: 'running',
      provenance: 'proposal'
    }
  })
  emit({ ...run, sequence: 4, kind: 'requested', request: { ...request, kind: 'file', deadline } })
  const answer = vi.spyOn(provider, 'answer').mockResolvedValue({ value: true })
  const approve = () => item.answer({ ...run, ...request, decision: 'approve' })
  const end = () => emit({ ...run, sequence: 5, kind: 'interrupted' })
  return { approve, answer, folders, readText, end }
}

it('prüft entzogene Rechte nach der Dateiprüfung erneut und gibt die Anfrage wieder frei', async () => {
  let allowed = true
  const { approve, answer, readText } = await fileApproval(undefined, () => allowed)
  readText.mockImplementationOnce(async () => {
    allowed = false
    return { text: 'alt', version: '1' }
  })
  expect(await approve()).toEqual({ reason: 'permission-required' })
  expect(answer).not.toHaveBeenCalled()
  allowed = true
  expect(await approve()).toEqual({ value: true })
  expect(answer).toHaveBeenCalledOnce()
})

it('erteilt keine während der Prüfung abgelaufene Freigabe', async () => {
  vi.useFakeTimers()
  const deadline = Date.now() + 100
  const { approve, answer, readText } = await fileApproval(deadline)
  readText.mockImplementationOnce(async () => {
    vi.setSystemTime(deadline)
    return { text: 'alt', version: '1' }
  })
  expect(await approve()).toEqual({ reason: 'expired' })
  expect(answer).not.toHaveBeenCalled()
})

it('übernimmt frühe Ereignisse der neuen Quelle erst nach bestätigter Wiederanbindung', async () => {
  const { provider, item, send, sessionId, emit } = await setup()
  const runId = await send()
  provider.recover = async (snapshot, source) => {
    source({ kind: 'interrupted', sessionId, runId, sequence: 3 })
    expect(item.snapshot).toMatchObject({ control: 'reconnecting' })
    return { value: snapshot }
  }
  emit({ kind: 'connection-lost', sessionId, sequence: 3 })
  await vi.waitFor(() => expect(item.snapshot.phase).toBe('free'))
  expect(item.snapshot.lastRun?.result.kind).toBe('interrupted')
})

it('erlaubt nach fehlender Ordnerbindung einen neuen Versuch und sendet die Freigabe nur einmal', async () => {
  const { approve, answer, folders, readText } = await fileApproval()
  vi.spyOn(folders, 'claim')
    .mockResolvedValueOnce({ reason: 'missing-folder' })
    .mockResolvedValueOnce({ reason: 'busy' })
  expect(await approve()).toEqual({ reason: 'missing-folder' })
  expect(await approve()).toEqual({ reason: 'folder-busy' })
  expect(readText).not.toHaveBeenCalled()
  expect(answer).not.toHaveBeenCalled()
  expect(await approve()).toEqual({ value: true })
  expect(readText).toHaveBeenCalledBefore(answer)
  expect(await approve()).toEqual({ reason: 'busy' })
  expect(answer).toHaveBeenCalledOnce()
})

it('verwirft die Freigabe, wenn der Lauf beim Lesen des Ausgangsstands endet', async () => {
  const { approve, answer, readText, end } = await fileApproval()
  readText.mockImplementationOnce(async () => {
    end()
    return { text: 'alt', version: '1' }
  })
  expect(await approve()).toEqual({ reason: 'wrong-request' })
  expect(answer).not.toHaveBeenCalled()
})

it('behält nach positivem Nachweis denselben Lauf und ignoriert die alte Quelle', async () => {
  const { provider, item, send, sessionId, start, emit } = await setup()
  const runId = await send()
  let next: ((event: NativeEvent) => void) | undefined
  provider.recover = async (snapshot, source) => {
    next = source
    return { value: snapshot }
  }
  emit({ kind: 'connection-lost', sessionId, sequence: 3 })
  expect(item.snapshot).toMatchObject({ phase: 'active', control: 'reconnecting' })
  await vi.waitFor(() => expect(item.snapshot).not.toHaveProperty('control'))
  emit({ kind: 'completed', sessionId, runId, sequence: 3 })
  expect(item.snapshot.phase).toBe('active')
  next?.({ kind: 'interrupted', sessionId, runId, sequence: 3 })
  expect(item.snapshot.lastRun?.result.kind).toBe('interrupted')
  expect(start).toHaveBeenCalledOnce()
})
it('begrenzt die Wartezeit und beendet beim Ausbleiben des Nachweises als unbekannt', async () => {
  vi.useFakeTimers()
  const { provider, item, send, sessionId, start, emit } = await setup()
  const runId = await send()
  provider.recover = () => new Promise(() => {})
  emit({ kind: 'text-delta', sessionId, runId, sequence: 3, text: 'Test läuft' })
  emit({ kind: 'connection-lost', sessionId, sequence: 4 })
  await vi.advanceTimersByTimeAsync(5000)
  expect(item.snapshot).toMatchObject({ phase: 'ended', lastRun: { runId, result: { kind: 'unknown' } } })
  expect(start).toHaveBeenCalledOnce()
})
it('meldet beim Unterbrechen erst den laufenden Abbruch, niemals späten Erfolg', async () => {
  const { provider, item, send, sessionId, emit } = await setup()
  const runId = await send()
  provider.interrupt = async () => ({ value: true })
  await item.interrupt({ sessionId, runId })
  expect(item.snapshot).toMatchObject({ phase: 'active', control: 'interrupting' })
  emit({ kind: 'completed', sessionId, runId, sequence: 3 })
  expect(item.snapshot.lastRun?.result.kind).toBe('unknown')
})
it('unterbricht beim App-Ende bestätigte Aufträge und räumt den Adapter danach auf', async () => {
  const { provider, registry, item, send } = await setup()
  await send()
  const stop = vi.spyOn(provider, 'interrupt')
  expect(registry.runningCount()).toBe(1)
  await registry.shutdown()
  expect(stop).toHaveBeenCalledOnce()
  expect(item.snapshot.lastRun?.result.kind).toBe('interrupted')
  expect(registry.runningCount()).toBe(0)
})
it('lässt beim Verbindungsverlust vor der Bestätigung den Ausgang offen', async () => {
  const { provider, item, sessionId, draft, emit } = await setup()
  provider.start = async () => {
    emit({ kind: 'connection-lost', sessionId, sequence: 1 })
    return { reason: 'connection-lost' }
  }
  await item.start(draft)
  expect(item.snapshot.phase).toBe('ended')
  expect(item.snapshot.lastRun).toBeNull()
  expect(item.entry.conversation.history.at(-1)?.events.at(-1)?.kind).toBe('connection-lost')
})
it('bindet nach Neustart eine freie Session vor der nächsten Eingabe genau einmal an', async () => {
  const { data, sessionId, draft } = await setup()
  const provider = fakeNativeProvider('complete')
  const resume = vi.spyOn(provider, 'resume')
  const registry = createNativeSessions(data, provider, fakeNativeFolders())
  const found = registry.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const [first, second] = await Promise.all([
    found.value.start(draft),
    found.value.start({ ...draft, commandId: 'two' })
  ])
  expect(first).toMatchObject({ value: { snapshot: { phase: 'free', lastRun: { result: { kind: 'completed' } } } } })
  expect(second).toEqual({ reason: 'busy' })
  expect(resume).toHaveBeenCalledOnce()
})
it.each(['wrong-account', 'missing-folder', 'session-not-found', 'busy'] as const)(
  'lässt den Verlauf bei %s lesbar und startet nichts',
  async (reason) => {
    const { data, sessionId, draft } = await setup()
    const provider = fakeNativeProvider('complete')
    const folders = fakeNativeFolders()
    if (reason === 'wrong-account')
      provider.connection = async () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'another') })
    else if (reason === 'session-not-found') provider.resume = async () => ({ reason })
    else folders.claim = async () => ({ reason })
    const start = vi.spyOn(provider, 'start')
    const registry = createNativeSessions(data, provider, folders)
    const found = registry.find(root, sessionId)
    if ('reason' in found) throw Error(found.reason)
    expect(await found.value.start(draft)).toEqual({ reason })
    expect(start).not.toHaveBeenCalled()
    expect(registry.list(root)).toMatchObject({ value: [{ sessionId }] })
  }
)
it('verwirft nach einer Dateiänderung einen Nachweis zum falschen Thread', async () => {
  const { provider, item, send, sessionId, start, emit } = await setup()
  const runId = await send()
  provider.recover = async (snapshot) => ({ value: { ...snapshot, threadId: parse(threadId, 'wrong') } })
  emit({
    kind: 'tool',
    sessionId,
    runId,
    sequence: 3,
    tool: {
      actionId: parse(actionId, 'write'),
      action: 'file',
      target: 'src/a.ts',
      provenance: 'observed',
      status: 'completed'
    }
  })
  emit({ kind: 'connection-lost', sessionId, sequence: 4 })
  await vi.waitFor(() => expect(item.snapshot.phase).toBe('ended'))
  expect(item.snapshot.lastRun?.result.kind).toBe('unknown')
  expect(item.entry.conversation.history.at(-1)?.events.at(-2)).toMatchObject({ tool: { target: 'src/a.ts' } })
  expect(start).toHaveBeenCalledOnce()
})
it('hält den letzten bestätigten Stand auch beim erzwungenen Abbau und lässt alte Quellen stumm', async () => {
  const { data, registry, emit, send, sessionId } = await setup()
  const runId = await send()
  emit({ kind: 'text-delta', sessionId, runId, sequence: 3, text: 'angefangen' })
  registry.dispose()
  emit({ kind: 'completed', sessionId, runId, sequence: 4 })
  const found = createNativeSessions(data, fakeNativeProvider(), fakeNativeFolders()).find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  expect(found.value.snapshot.lastRun?.result.kind).toBe('unknown')
  expect(found.value.entry.conversation.history[0]?.events).toContainEqual(
    expect.objectContaining({ text: 'angefangen' })
  )
})
it('zeigt eine endgültige Ablehnung auch nach dem Neustart nie als angenommen', async () => {
  const { start, item, draft, data, sessionId } = await setup()
  start.mockResolvedValue({ reason: 'rate-limited' })
  expect(await item.start(draft)).toEqual({ reason: 'rate-limited' })
  expect(item.entry.conversation.history).toEqual([])
  expect(await item.start(draft)).toEqual({ reason: 'rate-limited' })
  expect(start).toHaveBeenCalledOnce()
  const provider = fakeNativeProvider('complete')
  const retry = vi.spyOn(provider, 'start')
  const restored = createNativeSessions(data, provider, fakeNativeFolders()).find(root, sessionId)
  if ('reason' in restored) throw Error(restored.reason)
  expect(await restored.value.start(draft)).toEqual({ reason: 'rate-limited' })
  expect(retry).not.toHaveBeenCalled()
  expect(await restored.value.start({ ...draft, commandId: 'two' })).toHaveProperty('value')
})
it('hält eine unbestätigte Annahme als unbekannt fest und sendet nicht erneut', async () => {
  const { start, item, draft } = await setup()
  start.mockResolvedValue({ reason: 'timeout' })
  expect(await item.start(draft)).toEqual({ reason: 'unclear' })
  expect(item.entry.conversation.history.at(-1)?.events).toMatchObject([{ kind: 'connection-lost' }])
  expect(await item.start(draft)).toEqual({ reason: 'unclear' })
  expect(start).toHaveBeenCalledOnce()
})
it.each(['interrupt', 'gap'])('löst nach unklarem Ausgang die alte Bindung vor dem Fortsetzen (%s)', async (mode) => {
  const { item, provider, sessionId, send, emit } = await setup()
  const runId = await send()
  if (mode === 'interrupt') {
    provider.interrupt = async () => ({ value: true })
    await item.interrupt({ sessionId, runId })
  }
  emit({ kind: 'completed', sessionId, runId, sequence: mode === 'gap' ? 9 : 3 })
  expect(item.snapshot.phase).toBe('ended')
  expect(await item.resume()).toMatchObject({ value: { snapshot: { phase: 'free', sessionId } } })
})
it('bindet vor der ausdrücklichen Skill-Auswahl den gespeicherten Thread wieder an', async () => {
  const { data, sessionId } = await setup()
  const provider = fakeNativeProvider('complete')
  const resume = vi.spyOn(provider, 'resume')
  provider.skills = async () => ({ value: ['demo'] })
  const found = createNativeSessions(data, provider, fakeNativeFolders()).find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  expect(resume).not.toHaveBeenCalled()
  expect(await found.value.skills()).toEqual({ value: ['demo'] })
  expect(resume).toHaveBeenCalledOnce()
})
it('führt nach Neustart und erneutem Verlust ohne neuen Auftrag die Folge lückenlos weiter', async () => {
  const { data, sessionId, send, registry } = await setup()
  await send()
  registry.dispose()
  const provider = fakeNativeProvider('complete')
  const source = vi.spyOn(provider, 'resume')
  const again = createNativeSessions(data, provider, fakeNativeFolders()).find(root, sessionId)
  if ('reason' in again) throw Error(again.reason)
  expect(again.value.entry.conversation.history.at(-1)?.events.at(-1)).toMatchObject({
    kind: 'connection-lost',
    sequence: 3
  })
  await again.value.resume()
  source.mock.calls[0]?.[1]({ kind: 'connection-lost', sessionId, sequence: 4 })
  const read = createNativeSessions(data, fakeNativeProvider(), fakeNativeFolders()).find(root, sessionId)
  if ('reason' in read) throw Error(read.reason)
  expect(read.value.entry.conversation.history.at(-1)?.events.map((event) => event.sequence)).toEqual([1, 2, 3, 4])
})
