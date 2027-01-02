import { expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider, type FakeCompaction } from '@tests/fakes/native-agent-provider'
import { confirmedSession } from '@tests/fakes/session-service'
import { root, shareable } from './computer'
import { register } from './interrupted-native'

type Stop = 'lost' | 'closed' | 'refused' | 'confirmed' | 'login' | 'shutdown' | 'unclear' | 'crash' | 'late'

async function beginCompaction(mode: FakeCompaction) {
  const data = nativeAppData()
  const file = storedFile(data, APP_FILES.sessionRegister)
  const before = register(file, 12)
  const provider = fakeNativeProvider('complete', 'fake', mode)
  const first = shareable({ data, sessionRegister: before, provider })
  const { sessionId, start } = await first.open()
  expect(await start()).toHaveProperty('value')
  const found = first.sessions.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  await found.value.compact()
  if (mode === 'silent') expect(found.value.compactions()).toMatchObject({ value: [{ state: 'requested' }] })
  return { data, file, before, provider, sessions: first.sessions, sessionId, item: found.value }
}

type Compaction = Awaited<ReturnType<typeof beginCompaction>>

async function stopSession({ item, provider, sessionId }: Compaction, stop?: Stop) {
  if (stop === 'lost') {
    vi.spyOn(provider, 'close').mockResolvedValue({ reason: 'unclear' })
    provider.report(sessionId, { kind: 'connection-lost' })
  }
  if (stop === 'refused') {
    vi.spyOn(provider, 'close').mockResolvedValue({ reason: 'unclear' })
    expect(await item.close()).toEqual({ reason: 'unclear' })
  }
  if (stop === 'closed') {
    expect(await item.close()).toEqual({ value: true })
    expect(item.unconfirmed()).toBe(false)
  }
}

async function interrupt(mode: FakeCompaction, stop?: Stop) {
  const running = await beginCompaction(mode)
  const { data, file, before, provider, sessions, sessionId, item } = running
  if (stop === 'late') {
    provider.report(sessionId, { kind: 'compacted', outcome: 'completed' })
    expect(await item.compact()).toEqual({ reason: 'busy' })
  }
  await stopSession(running, stop)
  if (stop === 'login') expect(await item.acceptLogin()).toHaveProperty('value')
  if (stop === 'confirmed') {
    const requestId = item.entry.compactions?.[0]?.id
    expect(requestId).toBeDefined()
    provider.report(sessionId, { kind: 'compacted', outcome: 'completed', requestId })
  }
  if (stop === 'shutdown') sessions.dispose()
  before.shutdown()
  return { data, file, sessionId }
}

async function restart(mode: FakeCompaction, state = 'vollständig', stop?: Stop) {
  const { data, file, sessionId } = await interrupt(mode, stop)
  const saved = state === 'weg' ? storedFile(nativeAppData(), APP_FILES.sessionRegister) : file
  if (state === 'unlesbar') vi.spyOn(saved, 'read').mockReturnValue({ ok: false, reason: 'io' })
  const next = register(saved, 20)
  const agent = fakeNativeProvider('wait', 'fake', 'complete')
  const resume = vi.spyOn(agent, 'resume')
  const compact = vi.spyOn(agent, 'compact' as never)
  const later = shareable({ data, sessionRegister: next, provider: agent })
  const again = later.sessions.find(root, sessionId)
  if ('reason' in again) throw Error(again.reason)
  return { data, sessions: later.sessions, item: again.value, next, sessionId, resume, compact }
}

it.each(['silent', 'unclear'] as const)('akzeptiert das bestätigte Chatende beim Anmeldewechsel (%s)', async (mode) => {
  await interrupt(mode, 'login')
})

for (const state of ['vollständig', 'weg']) {
  it.each(['silent', 'unclear'] as const)(
    'gibt den Chat nach bestätigtem Schließen frei, ohne den Verdichtungserfolg zu behaupten (' + state + ', %s)',
    async (mode) => {
      const { item, next, compact } = await restart(mode, state, 'closed')
      expect(await item.resume()).toHaveProperty('value')
      expect(item.compactions()).toMatchObject({ value: [{ state: 'uncertain' }] })
      expect(compact).not.toHaveBeenCalled()
      next.shutdown()
    }
  )
  it('übernimmt einen nachgereichten Beleg für denselben Auftrag (' + state + ')', async () => {
    const { item, next, compact } = await restart('unclear', state, 'confirmed')
    expect(await item.resume()).toHaveProperty('value')
    expect(item.compactions()).toMatchObject({ value: [{ state: 'completed', trigger: 'requested' }] })
    expect(compact).not.toHaveBeenCalled()
    next.shutdown()
  })
}

// Weder das Schließen der App noch ein unbestätigter Versuch, den Chat zu schließen, ist ein Beleg.
for (const stop of ['crash', 'lost', 'refused', 'shutdown', 'unclear', 'late'] as const) {
  it.each(['vollständig', 'weg', 'unlesbar'])(
    'verlangt nach Kernende beim Verdichten einmal ein Ja (' + stop + ', Register: %s)',
    async (state) => {
      const mode = stop === 'unclear' || stop === 'late' ? 'unclear' : 'silent'
      const { data, item, next, sessionId, resume, compact } = await restart(mode, state, stop)
      expect(await item.resume()).toEqual({ reason: 'busy' })
      expect(next.read.get(sessionId)?.lifecycle).toBe('unclear')
      expect(resume).not.toHaveBeenCalled()
      const expected = [{ state: 'uncertain' }]
      if (stop === 'late') expected.push({ state: 'completed' })
      expect(item.compactions()).toMatchObject({ value: expected })
      const decision = confirmedSession()
      const confirm = vi.spyOn(decision, 'confirm')
      const result = await item.resume(decision)
      if (state === 'unlesbar') {
        expect(result).toEqual({ reason: 'storage', register: true })
        expect(resume).not.toHaveBeenCalled()
        next.shutdown()
        return
      }
      expect(confirm).toHaveBeenCalledOnce()
      expect(result).toHaveProperty('value')
      expect(resume).toHaveBeenCalledOnce()
      expect(compact).not.toHaveBeenCalled()
      next.shutdown()
      const fresh = register(storedFile(nativeAppData(), APP_FILES.sessionRegister), 30)
      const after = shareable({ data, sessionRegister: fresh }).sessions.find(root, sessionId)
      if ('reason' in after) throw Error(after.reason)
      expect(await after.value.resume()).toHaveProperty('value')
      expect(after.value.compactions()).toMatchObject({ value: expected })
      fresh.shutdown()
    }
  )
}

it.each(['complete', 'refuse', 'interrupt'] as const)(
  'fragt nach bestätigtem Ausgang der Verdichtung nicht erneut (%s)',
  async (mode) => {
    const { item, next } = await restart(mode)
    expect(await item.resume()).toHaveProperty('value')
    next.shutdown()
  }
)

it('behält die Sperre auch nach Umbenennen und zweitem Kernende ohne Register', async () => {
  const { data, sessions, item, next, sessionId } = await restart('silent')
  expect(item.snapshot.phase).toBe('ended')
  expect(item.compactionDone()).toEqual({ reason: 'busy' })
  expect(await item.compact(true)).toEqual({ reason: 'busy' })
  expect(sessions.overview.rename(root, sessionId, 'Neuer Name')).toHaveProperty('value')
  next.shutdown()
  const fresh = register(storedFile(nativeAppData(), APP_FILES.sessionRegister), 30)
  const after = shareable({ data, sessionRegister: fresh }).sessions.find(root, sessionId)
  if ('reason' in after) throw Error(after.reason)
  expect(after.value.entry.title).toBe('Neuer Name')
  expect(await after.value.resume()).toEqual({ reason: 'busy' })
  fresh.shutdown()
})
