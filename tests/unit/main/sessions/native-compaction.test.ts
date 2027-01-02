import { memoryChatFiles, memoryHistory, savedChats } from '@tests/fakes/native-history'
import { afterEach, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { testNativeSessions as createNativeSessions } from '@tests/fakes/native-registry'
import { createSessionOwnership } from '@src/main/providers'
import type { NativeHappening } from '@src/shared/work-contexts/native-facts'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider, type FakeCompaction } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'

// Native Verdichtung an der Session (M15, Ticket 71): Auftrag nur bei nachgewiesener Fähigkeit,
// eindeutig zugeordnet, nie wiederholt; das Protokoll übersteht den Neustart.

const root = absolutePath('/a')
const usage = { used: 900, limit: 1000, origin: 'reported' } as const
const options = { profile: 'read-only' as const, effort: null, model: 'm' }
const disposers: (() => void)[] = []
afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
})

async function session(provider: ReturnType<typeof fakeNativeProvider>, data = nativeAppData(), allows = () => true) {
  const ownership = createSessionOwnership()
  const source = vi.spyOn(provider, 'open')
  const registry = createNativeSessions(
    memoryHistory(data),
    provider,
    fakeNativeFolders(),
    undefined,
    allows,
    ownership
  )
  disposers.push(() => registry.dispose())
  const heard: NativeHappening[] = []
  registry.observe((_entry, happening) => heard.push(happening))
  const opened = await registry.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = registry.find(root, sessionId)
  const emit = source.mock.calls[0]?.[1]
  if ('reason' in found || !emit) throw Error('Quelle fehlt')
  const compactions = () => heard.filter((item) => item.kind === 'compaction')
  return { data, registry, item: found.value, emit, sessionId, compactions }
}

/** Ein beendeter Lauf mit Messung, danach frei für einen Auftrag. */
async function measured(compaction?: FakeCompaction, allows?: () => boolean) {
  const provider = fakeNativeProvider('wait', 'fake', compaction)
  const setup = await session(provider, undefined, allows)
  const { item, sessionId } = setup
  await item.start({ commandId: 'one', sessionId, prompt: 'Test', references: [], options })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const { runId } = item.snapshot
  provider.report(sessionId, { runId, kind: 'context-usage', usage })
  provider.report(sessionId, { runId, kind: 'completed' })
  return { ...setup, provider }
}

it('lehnt ohne nachgewiesene Fähigkeit ab und sendet nichts', async () => {
  const provider = fakeNativeProvider('complete')
  const { item } = await session(provider)
  expect(await item.compact()).toEqual({ reason: 'unsupported' })
  expect(item.compactions()).toEqual({ value: [] })
})

it('hält einen bestätigten Auftrag mit Vorher-Wert fest und meldet seinen Abschluss einmal', async () => {
  const { item, compactions, sessionId, provider } = await measured('twice')
  const compact = vi.spyOn(provider, 'compact' as never)
  const reply = await item.compact()
  // Genau ein gestarteter Auftrag, auch bei doppelter Abschlussmeldung.
  expect(compact).toHaveBeenCalledTimes(1)
  if ('reason' in reply) throw Error(reply.reason)
  expect(reply.value).toHaveLength(1)
  expect(reply.value[0]).toMatchObject({
    trigger: 'requested',
    state: 'completed',
    before: { used: 900, model: 'm' }
  })
  expect(reply.value[0]?.after).toBeUndefined()
  expect(item.snapshot.contextUsage).toBeUndefined()
  // Doppelte Abschlussmeldung: ein Eintrag, ein Abschluss, kein zweiter Auftrag.
  expect(compactions()).toEqual([
    { kind: 'compaction', sessionId, compactionId: reply.value[0]?.id, trigger: 'requested' }
  ])
  // Der lokale Verlauf bleibt vollständig und zeigt die Verdichtung.
  const events = item.entry.conversation.history.flatMap((turn) => turn.events.map((event) => event.kind))
  expect(events).toEqual(['started', 'text-delta', 'completed', 'compacted', 'compacted'])
})

it.each([
  ['Abbruch', 'interrupt', 'interrupted'],
  ['ungewisse Antwort', 'unclear', 'uncertain'],
  ['Ablehnung', 'refuse', 'refused']
] as const)('wiederholt nach %s nichts', async (_name, behaviour, state) => {
  const setup = await measured(behaviour)
  const compact = vi.spyOn(setup.provider, 'compact' as never)
  await setup.item.compact()
  expect(compact).toHaveBeenCalledTimes(1)
  expect(setup.item.compactions()).toMatchObject({ value: [{ trigger: 'requested', state }] })
  expect(setup.item.compactions()).toHaveProperty('value.length', 1)
  expect(setup.compactions()).toEqual([])
})

it('lässt nach unklarem Ausgang den Nutzer entscheiden: als erledigt markieren oder erneut anfordern (S-53)', async () => {
  const setup = await measured('unclear')
  const { item, sessionId, provider } = setup
  const compact = vi.spyOn(provider, 'compact' as never)
  await item.compact()
  // Ein späterer vollständiger Lauf gibt die Sperre nicht von selbst frei.
  await item.start({ commandId: 'two', sessionId, prompt: 'Weiter', references: [], options })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  provider.report(sessionId, { runId: item.snapshot.runId, kind: 'completed' })
  expect(await item.compact()).toEqual({ reason: 'busy' })
  expect(compact).toHaveBeenCalledTimes(1)
  // Erneut anfordern: genau ein neuer Auftrag, der unklare bleibt im Protokoll.
  // Der Fake antwortet wieder unklar: Auch der neue Auftrag bleibt unklar, nichts wiederholt ihn.
  expect(await item.compact(true)).toEqual({ reason: 'unclear' })
  expect(compact).toHaveBeenCalledTimes(2)
  expect(item.compactions()).toMatchObject({ value: [{ state: 'uncertain', cleared: true }, { state: 'uncertain' }] })
  expect(await item.compact()).toEqual({ reason: 'busy' })
  // Als erledigt markieren: keine Anfrage an den Anbieter, die Sperre ist gelöst.
  const done = await item.compactionDone()
  if ('reason' in done) throw Error(done.reason)
  expect(done.value.at(-1)).toMatchObject({ state: 'uncertain', cleared: true })
  expect(compact).toHaveBeenCalledTimes(2)
  // Nichts Unklares mehr offen: Erledigt markieren ändert nichts.
  expect(await item.compactionDone()).toEqual({ value: done.value })
})

it('fordert ohne unklaren Ausgang nicht erneut an', async () => {
  const setup = await measured('complete')
  expect(await setup.item.compact(true)).toEqual({ reason: 'invalid' })
})

it('sperrt den Auftrag bei laufender Arbeit und bei offenem Auftrag', async () => {
  const running = await session(fakeNativeProvider('wait', 'fake', 'complete'))
  const { item, sessionId } = running
  await item.start({ commandId: 'one', sessionId, prompt: 'Test', references: [], options })
  expect(await item.compact()).toEqual({ reason: 'busy' })

  const silent = await measured('silent')
  expect(await silent.item.compact()).toHaveProperty('value')
  expect(await silent.item.compact()).toEqual({ reason: 'busy' })
  expect(silent.item.compactions()).toMatchObject({ value: [{ state: 'requested' }] })
})

it('ordnet eine vom Anbieter gemeldete Verdichtung als Beobachtung zu und hält die Folgemessung fest', async () => {
  const setup = await session(fakeNativeProvider('wait'))
  const { item, emit, sessionId, compactions } = setup
  await item.start({ commandId: 'one', sessionId, prompt: 'Test', references: [], options })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const run = { sessionId, runId: item.snapshot.runId }
  emit({ ...run, kind: 'context-usage', usage, sequence: 3 })
  emit({ ...run, kind: 'compacted', outcome: 'completed', sequence: 4 })
  emit({ ...run, kind: 'context-usage', usage: null, sequence: 5 })
  emit({ ...run, kind: 'compacted', outcome: 'completed', sequence: 6 })
  emit({ ...run, kind: 'context-usage', usage: { ...usage, used: 120 }, sequence: 7 })
  expect(item.compactions()).toMatchObject({
    value: [{ trigger: 'provider', state: 'completed', runId: run.runId, before: { used: 900 }, after: { used: 120 } }]
  })
  expect(compactions()).toEqual([
    { kind: 'compaction', sessionId, compactionId: 'observed-4', trigger: 'provider', runId: run.runId }
  ])
})

it('startet bei hoher Belegung nichts von selbst', async () => {
  const provider = fakeNativeProvider('wait', 'fake', 'complete')
  const compact = vi.spyOn(provider, 'compact' as never)
  const { item, emit, sessionId } = await session(provider)
  await item.start({ commandId: 'one', sessionId, prompt: 'Test', references: [], options })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const run = { sessionId, runId: item.snapshot.runId }
  emit({ ...run, kind: 'context-usage', usage: { ...usage, used: 990 }, sequence: 3 })
  emit({ ...run, kind: 'completed', sequence: 4 })
  expect(compact).not.toHaveBeenCalled()
  expect(item.compactions()).toEqual({ value: [] })
})

it('behält Protokoll, Zeitpunkt, Herkunft und Werte über den Neustart; ein offener Auftrag wird unklar', async () => {
  const silent = await measured('silent')
  expect(await silent.item.compact()).toHaveProperty('value')
  expect(silent.registry.flushHistory(root)).toBe(true)
  const again = createNativeSessions(
    memoryHistory(silent.data),
    fakeNativeProvider('wait', 'fake', 'complete'),
    fakeNativeFolders()
  )
  disposers.push(() => again.dispose())
  const found = again.find(root, silent.sessionId)
  if ('reason' in found) throw Error(found.reason)
  const reply = found.value.compactions()
  expect(reply).toMatchObject({ value: [{ trigger: 'requested', state: 'uncertain', before: { used: 900 } }] })
  expect('value' in reply && reply.value[0]?.at).toEqual(expect.any(Number))
  // Unklar: kein zweiter Auftrag, bis ein späterer Lauf vollständig endet.
  expect(await found.value.compact()).toEqual({ reason: 'busy' })
})

it('behält eine beobachtete Verdichtung mit Vorher- und Nachherwert über den Neustart', async () => {
  const setup = await session(fakeNativeProvider('wait'))
  const { item, emit, sessionId, data, registry } = setup
  await item.start({ commandId: 'one', sessionId, prompt: 'Test', references: [], options })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const run = { sessionId, runId: item.snapshot.runId }
  emit({ ...run, kind: 'context-usage', usage, sequence: 3 })
  emit({ ...run, kind: 'compacted', outcome: 'completed', sequence: 4 })
  // Die Folgemessung wird nur verzögert gesichert; der Neustart danach muss sie trotzdem kennen.
  emit({ ...run, kind: 'context-usage', usage: { ...usage, used: 120 }, sequence: 5 })
  expect(registry.flushHistory(root)).toBe(true)
  const again = createNativeSessions(memoryHistory(data), fakeNativeProvider('wait'), fakeNativeFolders())
  disposers.push(() => again.dispose())
  const found = again.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  expect(found.value.compactions()).toMatchObject({
    value: [{ trigger: 'provider', state: 'completed', before: { used: 900 }, after: { used: 120 } }]
  })
  const events = found.value.entry.conversation.history.flatMap((turn) => turn.events.map((event) => event.kind))
  expect(events).toContain('compacted')
})

it('verwirft ein unlesbares Protokoll, ohne das Register unlesbar zu machen', async () => {
  const setup = await session(fakeNativeProvider('complete'))
  expect(setup.registry.flushHistory(root)).toBe(true)
  const files = memoryChatFiles(setup.data)
  const names = files.names()
  const name = 'value' in names ? names.value.find((one) => /^\w{40}\.json$/.test(one)) : undefined
  const text = files.read(name!)
  if ('reason' in text) throw Error(text.reason)
  files.write(name!, text.value!.replace('"entry":{', '"entry":{"compactions":[{"id":"","state":"kaputt"}],'))
  expect(savedChats(setup.data)).toContain('kaputt')
  const again = createNativeSessions(memoryHistory(setup.data), fakeNativeProvider('complete'), fakeNativeFolders())
  disposers.push(() => again.dispose())
  const found = again.find(root, setup.sessionId)
  if ('reason' in found) throw Error(found.reason)
  expect(found.value.compactions()).toEqual({ value: [] })
})

it.each(['Anbieter', 'Nutzer'])('sendet keine überholte Wiederholung nach Klärung durch %s', async (by) => {
  const { item, provider, sessionId } = await measured('unclear')
  const compact = vi.spyOn(provider, 'compact' as never)
  expect(await item.compact()).toEqual({ reason: 'unclear' })
  const log = item.compactions()
  if ('reason' in log || !log.value[0]) throw Error('Auftrag fehlt')
  const requestId = log.value[0].id
  const check = vi.spyOn(provider, 'capabilities')
  const retry = item.compact(true)
  expect(check).toHaveBeenCalledOnce()
  if (by === 'Anbieter') provider.report(sessionId, { kind: 'compacted', outcome: 'completed', requestId })
  else expect(item.compactionDone()).toHaveProperty('value')
  const resolved = item.compactions()
  expect(await retry).toEqual({ reason: 'invalid' })
  expect(compact).toHaveBeenCalledOnce()
  expect(item.compactions()).toEqual(resolved)
})

it.each([false, true])(
  'beachtet den Rechteentzug bei der letzten Fähigkeitsabfrage (Wiederholung: %s)',
  async (again) => {
    let allowed = true
    const { item, provider } = await measured(again ? 'unclear' : 'complete', () => allowed)
    if (again) expect(await item.compact()).toEqual({ reason: 'unclear' })
    const before = item.compactions()
    const send = vi.spyOn(provider, 'compact' as never)
    const capabilities = provider.capabilities.bind(provider)
    vi.spyOn(provider, 'capabilities')
      .mockImplementationOnce(capabilities)
      .mockImplementationOnce((...args) => {
        allowed = false
        return capabilities(...args)
      })
    const reply = await item.compact(again)
    expect(allowed).toBe(false)
    expect(send).not.toHaveBeenCalled()
    expect(reply).toEqual({ reason: 'permission-required' })
    expect(item.compactions()).toEqual(before)
  }
)
