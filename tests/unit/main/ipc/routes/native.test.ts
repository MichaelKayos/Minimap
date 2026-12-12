import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { actionId as actionIdSchema } from '@src/shared/sessions/native-values'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { routeNative } from '@src/main/ipc/routes/native'
import { createWindowScopes } from '@src/main/page/window-scope'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { createNativeSessions } from '@src/main/sessions'
import type { Page } from '@src/main/ports/page'
import type { AppData } from '@src/main/ports/app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { routeHarness } from '@tests/support/route-harness'

function page(id: number) {
  return { id, isDestroyed: () => false, isLoading: () => false, isCrashed: () => false, send: vi.fn() }
}
function memory() {
  let value: unknown
  const data: Pick<AppData, 'readChecked' | 'update'> = {
    readChecked: () => ({ ok: true, value }),
    update: (_file, change) => {
      value = structuredClone(change(value))
    }
  }
  return data
}
function setup(mode: 'wait' | 'complete' | 'question' = 'wait', data = memory()) {
  const a = page(1),
    b = page(2),
    other = page(3)
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) =>
      id === 0 ? null : { name: 'A', path: absolutePath(id === 3 ? '/other' : '/root') }
  }
  const scopes = createWindowScopes(vi.fn())
  const provider = fakeNativeProvider(mode)
  const sessions = createNativeSessions(data, provider, fakeNativeFolders())
  const { call, send } = routeHarness<Page>((router) => routeNative(router, sessions, registry, scopes.scopeOf))
  async function open() {
    const result = await call(native.open, 'fake', a)
    if ('reason' in result) throw Error(result.reason)
    const { sessionId } = result.value.snapshot
    return {
      sessionId,
      commandId: 'one',
      options: { model: 'm', effort: null, profile: 'read-only' as const },
      references: [],
      prompt: 'Test'
    }
  }
  return { a, b, other, data, provider, open, call, send, scopes, sessions }
}
describe('Native Sessions am Router', () => {
  it('lässt nur bestätigte Ordner und Profile zu', async () => {
    const { a, open, call, provider } = setup()
    expect(await call(native.folders, undefined, a)).toEqual({ value: [{ key: 'root', path: '/root', busy: false }] })
    expect(await call(native.open, { providerId: 'fake', folder: '/other' }, a)).toEqual({ reason: 'missing-folder' })
    const start = vi.spyOn(provider, 'start')
    const draft = await open()
    expect(await call(native.start, { ...draft, options: { ...draft.options, profile: 'approval' } }, a)).toEqual({
      reason: 'unsupported'
    })
    expect(start).not.toHaveBeenCalled()
  })
  it('reserviert vor dem ersten Warten, auch über Fenster hinweg', async () => {
    const { a, b, provider, open, call } = setup('complete')
    const draft = await open()
    const start = vi.spyOn(provider, 'start')
    const first = call(native.start, draft, a)
    expect(await call(native.start, { ...draft, commandId: 'two' }, b)).toEqual({ reason: 'busy' })
    const done = await first
    expect(done).toMatchObject({
      value: { snapshot: { phase: 'free', sequence: 3, lastRun: { result: { kind: 'completed' } } } }
    })
    expect(await call(native.start, draft, b)).toEqual(done)
    expect(start).toHaveBeenCalledTimes(1)
  })
  it('bewahrt den bestätigten Verlauf auch ohne erreichbaren Anbieter', async () => {
    const { a, data, open, call } = setup('complete')
    const draft = await open()
    const done = await call(native.start, draft, a)
    const again = setup('wait', data)
    const connect = vi.spyOn(again.provider, 'connection').mockReturnValue(new Promise(() => {}))
    expect(await again.call(native.snapshot, draft.sessionId, a)).toEqual(done)
    expect(await again.call(native.list, undefined, a)).toMatchObject({
      value: [{ sessionId: draft.sessionId, lastRun: { config: { cwd: '/root', model: 'm' } } }]
    })
    expect(connect).not.toHaveBeenCalled()
  })
  it('verweigert fremden Fenstern Verlauf und Steuerung und prüft fremde Felder', async () => {
    const { other, a, call, open, provider } = setup()
    const draft = await open()
    const start = vi.spyOn(provider, 'start')
    expect(await call(native.start, draft, other)).toEqual({ reason: 'missing' })
    expect(await call(native.snapshot, draft.sessionId, other)).toEqual({ reason: 'missing' })
    expect(await call(native.list, undefined, other)).toEqual({ value: [] })
    expect(await call(native.open, 'fake', page(0))).toEqual({ reason: 'missing' })
    const forged = { ...draft, cwd: '/other' }
    await expect(call(native.start, forged, a)).rejects.toThrow()
    expect(start).not.toHaveBeenCalled()
  })
  it('löst beim Wechsel nur das Abonnement und holt Ereignisse nach', async () => {
    const { a, b, call, send, open, scopes, provider } = setup()
    const draft = await open()
    const { sessionId } = draft
    await call(native.snapshot, sessionId, a)
    await call(native.snapshot, sessionId, b)
    send(native.unsubscribe, sessionId, a)
    const started = await call(native.start, draft, b)
    expect(a.send).not.toHaveBeenCalled()
    expect(b.send).toHaveBeenCalledTimes(2)
    if ('reason' in started || started.value.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    scopes.endScopeOf(b, 'reload')
    expect(await call(native.replay, { sessionId, after: 1 }, a)).toEqual({
      value: { events: [expect.objectContaining({ kind: 'text-delta', text: 'Hallo' })] }
    })
    const interrupt = vi.spyOn(provider, 'interrupt')
    await call(native.interrupt, { sessionId, runId: started.value.snapshot.runId }, a)
    expect(interrupt).toHaveBeenCalledOnce()
    expect(a.send).toHaveBeenCalledWith('native.resynced', expect.objectContaining({ control: 'interrupting' }))
    expect(a.send).toHaveBeenCalledTimes(2)
    expect(b.send).toHaveBeenCalledTimes(2)
    expect(await call(native.replay, { sessionId, after: 3 }, a)).toEqual({ value: { events: [] } })
    expect(await call(native.replay, { sessionId, after: 4 }, a)).toMatchObject({
      value: { snapshot: { phase: 'free', lastRun: { result: { kind: 'interrupted' } } } }
    })
  })
})
describe('Anbieterereignisse und Wiederanmeldung', () => {
  it('ignoriert Duplikate und ersetzt Lücken außerhalb des Puffers durch einen Snapshot', async () => {
    const { a, provider, open, call } = setup()
    const source = vi.spyOn(provider, 'open')
    const draft = await open()
    const { sessionId } = draft
    const reply = await call(native.start, draft, a)
    if ('reason' in reply || reply.value.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    const { runId } = reply.value.snapshot
    const emit = source.mock.calls[0]?.[1]
    if (!emit) throw Error('Quelle fehlt')
    function delta(sequence: number) {
      return { sessionId, runId, sequence, kind: 'text-delta' as const, text: 'x' }
    }
    emit(delta(2))
    expect(await call(native.replay, { sessionId, after: 2 }, a)).toEqual({ value: { events: [] } })
    for (let i = 3; i <= 132; i++) emit(delta(i))
    expect(await call(native.replay, { sessionId, after: 1 }, a)).toMatchObject({
      value: { snapshot: { sequence: 132 } }
    })
    expect(await call(native.replay, { sessionId, after: 131 }, a)).toEqual({ value: { events: [delta(132)] } })
    emit(delta(134))
    expect(await call(native.snapshot, sessionId, a)).toMatchObject({
      value: { snapshot: { phase: 'ended', lastRun: { result: { kind: 'unknown' } } } }
    })
  })
  it('setzt erst nach ausdrücklichem Fortsetzen fort und verwirft veraltete Entscheidungen', async () => {
    const { a, open, call, data } = setup('question')
    const draft = await open()
    const result = await call(native.start, draft, a)
    if ('reason' in result || result.value.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    const { runId, sessionId } = result.value.snapshot
    const next = setup('complete', data)
    const start = vi.spyOn(next.provider, 'start')
    expect(await next.call(native.snapshot, sessionId, a)).toMatchObject({
      value: { snapshot: { phase: 'ended', lastRun: { result: { kind: 'unknown' } } } }
    })
    const input = { sessionId, runId, requestId: 'q', actionId: 'a', subject: 'Weiter?', decision: 'deny' as const }
    expect(await next.call(native.answer, input, a)).toEqual({ reason: 'wrong-run' })
    expect(await next.call(native.resume, sessionId, a)).toMatchObject({
      value: { snapshot: { phase: 'free', sessionId } }
    })
    await next.call(native.start, draft, a)
    expect(start).not.toHaveBeenCalled()
    await next.call(native.start, { ...draft, commandId: 'two' }, a)
    expect(start).toHaveBeenCalledOnce()
    expect(await next.call(native.close, sessionId, a)).toEqual({ value: true })
  })
  it('lässt nur die offene Frage beantworten, ohne ausführbare Freigaben anzunehmen', async () => {
    const { a, b, open, call, provider } = setup('question')
    const draft = await open()
    const result = await call(native.start, draft, a)
    if ('reason' in result || result.value.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    const { runId, sessionId } = result.value.snapshot
    const input = { sessionId, runId, requestId: 'q', actionId: 'a', subject: 'Weiter?' }
    const answer = vi.spyOn(provider, 'answer')
    expect(await call(native.answer, { ...input, decision: 'approve' }, a)).toEqual({ reason: 'unsupported' })
    expect(await call(native.answer, { ...input, subject: '?', decision: 'deny' }, a)).toEqual({
      reason: 'wrong-request'
    })
    expect(await call(native.answer, { ...input, decision: 'reply', text: 'Ja' }, b)).toEqual({ value: true })
    expect(await call(native.answer, { ...input, decision: 'deny' }, a)).toEqual({ reason: 'wrong-run' })
    expect(answer).toHaveBeenCalledOnce()
  })
  it('weist unbekannte Anbieter zurück und bindet das angemeldete Konto', async () => {
    const { a, call } = setup()
    expect(await call(native.open, 'other', a)).toEqual({ reason: 'unsupported' })
    expect(await call(native.capabilities, 'other', a)).toEqual({ reason: 'missing' })
    expect(await call(native.connection, 'fake', a)).toMatchObject({ state: 'ready' })
    expect(await call(native.capabilities, 'fake', a)).toMatchObject({ value: { features: { stream: 'confirmed' } } })
    await call(native.signOut, 'fake', a)
    expect(await call(native.open, 'fake', a)).toEqual({ reason: 'signed-out' })
    await call(native.cancelSignIn, 'fake', a)
    expect(await call(native.signIn, 'fake', a)).toMatchObject({ state: 'ready' })
  })
})
describe('Gespeicherte Anzeigen', () => {
  it('reicht Zitate getrennt vom Auftrag weiter und speichert sie mit dem Verlauf', async () => {
    const { a, provider, data, call, open } = setup('complete')
    const draft = await open()
    const references = [{ kind: 'quote' as const, text: 'vorige Antwort' }]
    const start = vi.spyOn(provider, 'start')
    await call(native.start, { ...draft, references }, a)
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Test', references }))
    expect(await setup('wait', data).call(native.snapshot, draft.sessionId, a)).toMatchObject({
      value: { history: [{ references }] }
    })
  })
  it('begrenzt die Werkzeugausgabe und bewahrt bestätigte Fakten auf', async () => {
    const { a, provider, open, call, data } = setup()
    const source = vi.spyOn(provider, 'open')
    const draft = await open()
    const started = await call(native.start, draft, a)
    if ('reason' in started || started.value.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    const { sessionId, runId } = started.value.snapshot
    const emit = source.mock.calls[0]?.[1]
    if (!emit) throw Error('Quelle fehlt')
    const actionId = parse(actionIdSchema, 'tool')
    emit({
      sessionId,
      runId,
      sequence: 3,
      kind: 'tool',
      tool: {
        action: 'read',
        actionId,
        provenance: 'provider',
        status: 'completed',
        output: { text: 'x'.repeat(3000), truncated: false },
        exitCode: 0
      }
    })
    emit({ sessionId, runId, sequence: 4, kind: 'completed' })
    const restored = await setup('wait', data).call(native.snapshot, sessionId, a)
    expect(restored).toMatchObject({
      value: {
        history: [
          {
            events: [
              { kind: 'started' },
              { kind: 'text-delta' },
              { kind: 'tool', tool: { exitCode: 0, output: { text: 'x'.repeat(2000), truncated: true } } },
              { kind: 'completed' }
            ]
          }
        ]
      }
    })
  })
})
it('meldet Titel und Status nur den Übersichten der eigenen Umgebung', async () => {
  const { a, b, other, open, call } = setup()
  await call(native.overview, undefined, b)
  await call(native.overview, undefined, other)
  const draft = await open()
  expect(await call(native.rename, { sessionId: draft.sessionId, name: 'Plan' }, a)).toEqual({ value: true })
  await call(native.start, draft, a)
  const list = await call(native.overview, undefined, b)
  expect(list.sessions).toMatchObject([
    { id: draft.sessionId, kind: 'native', title: 'Plan', status: 'running', cwd: '/root' }
  ])
  expect(b.send).toHaveBeenLastCalledWith('native.overview-changed', list)
  expect(other.send).not.toHaveBeenCalled()
  expect(await call(native.rename, { sessionId: draft.sessionId, name: 'Fremd' }, other)).toEqual({ reason: 'missing' })
})
it('lässt nur das anfragende Fenster die Anmeldung abbrechen', async () => {
  const { a, b, call, provider } = setup()
  let done!: () => void
  const finish = new Promise<void>((resolve) => {
    done = resolve
  })
  provider.signIn = async () => {
    await finish
    return provider.connection()
  }
  const cancel = vi.spyOn(provider, 'cancelSignIn')
  const signing = call(native.signIn, 'fake', a)
  await call(native.cancelSignIn, 'fake', b)
  expect(cancel).not.toHaveBeenCalled()
  await call(native.cancelSignIn, 'fake', a)
  expect(cancel).toHaveBeenCalledOnce()
  done()
  await signing
})
