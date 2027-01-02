import { describe, expect, it, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { deferred } from '@tests/support/deferred'
import { setup } from './native-harness'
describe('Zugriff auf Chat, Entwurf und Abzweigung', () => {
  it('bietet bei einer Leseregel auch mit Werkzeugen keine Schreibprofile im Chat an', async () => {
    const { a, provider, call } = setup(
      'wait',
      nativeAppData(),
      (_, use) => !!use.preview || use.profile === 'read-only'
    )
    vi.spyOn(provider, 'capabilities').mockResolvedValue({
      value: {
        version: '1',
        models: [{ id: 'm', efforts: [], defaultEffort: null }],
        profiles: ['read-only', 'approval'],
        features: {
          stream: 'confirmed',
          sandbox: 'confirmed',
          'file-approval': 'confirmed',
          'command-approval': 'confirmed'
        }
      }
    })
    expect(await call(native.capabilities, 'fake', a)).toMatchObject({ value: { profiles: ['read-only'] } })
  })
  it('prüft vor und nach der lokalen Diagnose die Ordnerregel, ohne Kontozugriff', async () => {
    let permitted = true
    const { provider, call, a } = setup('wait', nativeAppData(), () => permitted)
    const connection = vi.spyOn(provider, 'connection')
    const value = { version: '2.1.346', protocol: 'approval', reason: null } as const
    const inspectRuntime = vi.fn(async () => value)
    expect(await call(native.runtime, 'fake', a)).toEqual({ reason: 'unsupported' })
    Object.assign(provider, { inspectRuntime })
    expect(await call(native.runtime, 'fake', a)).toEqual({ value })
    inspectRuntime.mockImplementationOnce(async () => {
      permitted = false
      return value
    })
    expect(await call(native.runtime, 'fake', a)).toEqual({ reason: 'permission-required' })
    expect(await call(native.runtime, 'fake', a)).toEqual({ reason: 'permission-required' })
    expect(inspectRuntime).toHaveBeenCalledTimes(2)
    expect(connection).not.toHaveBeenCalled()
  })
  it('startet bei gesperrtem Zugriff weder Verbindungsprobe noch Anmeldung oder Fähigkeitsabfrage', async () => {
    const { a, provider, call } = setup('wait', nativeAppData(), () => false)
    const connection = vi.spyOn(provider, 'connection')
    const login = vi.spyOn(provider, 'signIn')
    const capabilities = vi.spyOn(provider, 'capabilities')
    expect(await call(native.connection, 'fake', a)).toMatchObject({
      state: 'unavailable',
      reason: 'permission-required'
    })
    expect(await call(native.signIn, 'fake', a)).toMatchObject({ state: 'unavailable', reason: 'permission-required' })
    expect(await call(native.capabilities, 'fake', a)).toEqual({ reason: 'permission-required' })
    expect(connection).not.toHaveBeenCalled()
    expect(login).not.toHaveBeenCalled()
    expect(capabilities).not.toHaveBeenCalled()
  })
  it('lässt das zweite Fenster lesen und sperrt dort Schreiben, Fortsetzen und Unterbrechen', async () => {
    const { a, b, call, open, provider, send } = setup()
    const draft = await open()
    const id = draft.sessionId
    await call(native.snapshot, id, a)
    expect(await call(native.snapshot, id, b)).not.toHaveProperty('value.observing')
    expect(await call(native.resume, id, a)).toHaveProperty('value')
    expect(await call(native.snapshot, id, b)).toMatchObject({ value: { observing: true } })
    const start = vi.spyOn(provider, 'start')
    expect(await call(native.start, draft, b)).toEqual({ reason: 'busy' })
    expect(await call(native.resume, id, b)).toEqual({ reason: 'busy' })
    expect(start).not.toHaveBeenCalled()
    const result = await call(native.start, draft, a)
    if ('reason' in result || result.value.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    expect(
      await call(native.steer, { sessionId: id, runId: result.value.snapshot.runId, text: 'Korrektur' }, b)
    ).toEqual({ reason: 'busy' })
    expect(await call(native.interrupt, { sessionId: id, runId: result.value.snapshot.runId }, b)).toEqual({
      reason: 'busy'
    })
    expect(b.send).toHaveBeenCalled()
    send(native.unsubscribe, id, a)
    expect(await call(native.snapshot, id, b)).not.toHaveProperty('value.observing')
    expect(start).toHaveBeenCalledOnce()
  })
  it('beschränkt die Leseansicht auf ihre Umgebung und gibt keine Bindung an fremde Fenster', async () => {
    const { open, a, other, call, sessions, provider } = setup()
    const { sessionId } = await open()
    const request = { sessionId, query: { kind: 'list' as const, archived: false } }
    const discover = vi.fn(async () => ({ value: { kind: 'list' as const, items: [] } }))
    provider.discover = discover
    expect(await call(native.discover, request, other)).toEqual({ reason: 'missing' })
    expect(discover).not.toHaveBeenCalled()
    expect(await call(native.discover, request, a)).toEqual({ value: { kind: 'list', items: [] } })
    expect(discover).toHaveBeenCalledOnce()
    expect(discover).toHaveBeenCalledWith(sessionId, request.query, expect.any(Set))
    sessions.dispose()
  })
  it('zweigt in einen eigenen Thread mit Entwurf ab und sendet weder Freigaben noch Nachrichten', async () => {
    const { open, call, a, b, other, provider } = setup('complete')
    const input = await open()
    const started = await call(native.start, input, a)
    if ('reason' in started) throw Error(started.reason)
    const { snapshot } = started.value
    const request = {
      sessionId: input.sessionId,
      commandId: input.commandId,
      sequence: snapshot.sequence,
      text: 'Bisheriger Kontext',
      name: 'Abzweigung'
    }
    const start = vi.spyOn(provider, 'start')
    await call(native.snapshot, input.sessionId, a)
    await call(native.resume, input.sessionId, a)
    expect(await call(native.fork, request, b)).toEqual({ reason: 'busy' })
    expect(await call(native.fork, request, other)).toHaveProperty('reason', 'missing')
    expect(await call(native.fork, { ...request, sequence: 0 }, a)).toHaveProperty('reason', 'busy')
    expect(await call(native.fork, { ...request, commandId: 'fremd' }, a)).toHaveProperty('reason', 'invalid-input')
    const fork = await call(native.fork, request, a)
    if ('reason' in fork) throw Error(fork.reason)
    expect(fork.value.snapshot.threadId).not.toBe(snapshot.threadId)
    expect(await call(native.snapshot, fork.value.snapshot.sessionId, a)).toMatchObject({
      value: { history: [], draft: { text: request.text, items: [], references: [] } }
    })
    expect(start).not.toHaveBeenCalled()
    const query = { sessionId: snapshot.sessionId, scope: 'session' as const }
    expect(await call(native.changeFile, { ...query, entry: 'file', version: 'fake', action: 'revert' }, b)).toEqual({
      reason: 'busy'
    })
    expect(await call(native.changes, query, other)).toHaveProperty('reason', 'missing')
    expect(await call(native.changes, query, a)).toMatchObject({ value: { files: [], turns: [{ commandId: 'one' }] } })
    expect(
      await call(native.changeFile, { ...query, entry: 'file', version: 'fake', action: 'revert' }, a)
    ).toHaveProperty('reason', 'invalid-input')
  })
  it('speichert Entwürfe mit Versionsschutz getrennt vom Verlauf und an die Umgebung gebunden', async () => {
    const { open, call, data, a, b, other } = setup()
    const { sessionId, options } = await open()
    const draft = {
      revision: 'first',
      text: 'Merken',
      quote: 'Text',
      references: [],
      items: [{ id: 'one', text: 'Später', quote: '', references: [], options }]
    }
    const input = { sessionId, previous: null, draft }
    expect(await call(native.saveHistory, sessionId, other)).toEqual({ reason: 'missing' })
    expect(await call(native.saveHistory, sessionId, a)).toEqual({ value: true })
    expect(await call(native.saveDraft, input, other)).toEqual({ reason: 'missing' })
    expect(await call(native.saveDraft, input, a)).toEqual({ value: true })
    expect(await call(native.overview, undefined, b)).toMatchObject({
      sessions: [{ id: sessionId, hasNativeDraft: true }]
    })
    await call(native.snapshot, sessionId, a)
    await call(native.resume, sessionId, a)
    expect(await call(native.snapshot, sessionId, b)).not.toHaveProperty('value.draft')
    expect(await call(native.saveDraft, { ...input, previous: 'first' }, b)).toEqual({ reason: 'busy' })
    expect(await call(native.saveDraft, { ...input, draft: { ...draft, revision: 'second' } }, b)).toEqual({
      reason: 'busy'
    })
    const next = setup('wait', data)
    expect(await next.call(native.snapshot, sessionId, next.a)).toMatchObject({ value: { draft, history: [] } })
    vi.spyOn(data, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
    expect(
      await next.call(native.saveDraft, { ...input, previous: 'first', draft: { ...draft, revision: 'retry' } }, next.a)
    ).toHaveProperty('reason', 'storage')
    expect(await next.call(native.snapshot, sessionId, next.a)).toMatchObject({ value: { draft } })
  })
  it('bewahrt nach dem Besitzwechsel B und bestätigt auch nach Neustart unter der alten Kennung nur A', async () => {
    const { open, call, send, a, b, provider, sessions, data } = setup('complete')
    const input = { ...(await open()), commandId: 'x', prompt: 'A' }
    const { sessionId, options } = input
    const item = { id: 'x', text: 'A', quote: '', references: [], options }
    const first = { revision: 'r1', text: '', quote: '', references: [], items: [item] }
    const draft = { ...first, revision: 'r2', items: [{ ...item, id: 'y', text: 'B' }] }
    const edit = { sessionId, previous: first.revision, draft }
    await call(native.snapshot, sessionId, a)
    expect(await call(native.saveDraft, { sessionId, previous: null, draft: first }, a)).toEqual({ value: true })
    expect(await call(native.snapshot, sessionId, b)).toHaveProperty('value.observing', true)

    const entered = deferred<void>()
    const release = deferred<void>()
    const complete = provider.start.bind(provider)
    const start = vi.spyOn(provider, 'start').mockImplementationOnce(async (request) => {
      entered.resolve()
      await release.promise
      return complete(request)
    })
    const pending = call(native.start, input, a)
    await Promise.race([entered.promise, pending])
    try {
      expect(await call(native.saveDraft, edit, b)).toEqual({ reason: 'busy' })
      expect(await call(native.snapshot, sessionId, a)).toMatchObject({
        value: { draft: first, history: [{ commandId: 'x', prompt: 'A', events: [] }] }
      })
      send(native.unsubscribe, sessionId, a)
      expect(await call(native.snapshot, sessionId, b)).toHaveProperty('value.draft', first)
      expect(await call(native.saveDraft, edit, b)).toEqual({ value: true })
      expect(await call(native.snapshot, sessionId, a)).toHaveProperty('value.observing', true)
    } finally {
      release.resolve()
    }
    const accepted = await pending
    expect(accepted).toMatchObject({
      value: { snapshot: { phase: 'free', lastRun: { result: { kind: 'completed' } } } }
    })
    expect(start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ sessionId, prompt: 'A' }))
    expect(await call(native.snapshot, sessionId, b)).toHaveProperty('value.draft', draft)

    sessions.dispose()
    const next = setup('complete', data)
    const retry = vi.spyOn(next.provider, 'start')
    const resume = vi.spyOn(next.provider, 'resume')
    expect(await next.call(native.snapshot, sessionId, next.b)).toHaveProperty('value.draft', draft)
    expect(await next.call(native.start, { ...input, prompt: 'B' }, next.b)).toStrictEqual({ reason: 'wrong-request' })
    expect(await next.call(native.start, input, next.b)).toEqual(accepted)
    expect(retry).not.toHaveBeenCalled()
    expect(resume).not.toHaveBeenCalled()
    expect(await next.call(native.snapshot, sessionId, next.b)).toMatchObject({
      value: { draft, history: [{ commandId: 'x', prompt: 'A' }] }
    })
    next.sessions.dispose()
  })
  it('bewahrt nach Besitzwechsel und abgelehntem Start den Auftrag A mit der Eingabe C im Journal', async () => {
    const { a, b, provider, open, call, send, sessions, data } = setup()
    const input = { ...(await open()), commandId: 'x', prompt: 'A' }
    const { sessionId, commandId, prompt, options } = input
    const items = [{ id: commandId, text: prompt, options, quote: '', references: [] }]
    const draft = { text: '', items, quote: '', references: [], revision: 'r1' }
    await call(native.snapshot, sessionId, a)
    expect(await call(native.saveDraft, { sessionId, previous: null, draft }, a)).toEqual({ value: true })
    expect(await call(native.snapshot, sessionId, b)).toHaveProperty('value.observing', true)

    const entered = deferred<void>()
    const refusal = deferred<{ reason: 'permission-required' }>()
    const start = vi.spyOn(provider, 'start').mockImplementationOnce(() => {
      entered.resolve()
      return refusal.promise
    })
    const pending = call(native.start, input, a)
    const updated = { ...draft, text: 'C', revision: 'r2' }
    await Promise.race([entered.promise, pending])
    try {
      send(native.unsubscribe, sessionId, a)
      expect(await call(native.snapshot, sessionId, b)).toMatchObject({
        value: { draft, history: [{ commandId, prompt, events: [] }] }
      })
      const edit = { sessionId, previous: draft.revision, draft: updated }
      expect(await call(native.saveDraft, edit, b)).toEqual({ value: true })
    } finally {
      refusal.resolve({ reason: 'permission-required' })
    }
    expect(await pending).toStrictEqual({ reason: 'permission-required', refusedCommandId: commandId })
    expect(start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ sessionId, prompt }))
    const retained = { value: { snapshot: { phase: 'free', lastRun: null }, history: [], draft: updated } }
    expect(await call(native.snapshot, sessionId, b)).toMatchObject(retained)
    sessions.dispose()

    const next = setup('wait', data)
    const retry = vi.spyOn(next.provider, 'start')
    expect(await next.call(native.snapshot, sessionId, next.b)).toMatchObject(retained)
    expect(retry).not.toHaveBeenCalled()
    next.sessions.dispose()
  })
  it('lenkt nur den passenden Lauf ohne ausstehende Entscheidung um', async () => {
    const { open, call, a, provider, data } = setup()
    const attached = vi.spyOn(provider, 'open')
    const message = await open()
    const result = await call(native.start, message, a)
    if ('reason' in result || result.value.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    const { sessionId, runId } = result.value.snapshot
    const input = { sessionId, runId, text: 'Korrektur' }
    expect(await call(native.steer, input, a)).toHaveProperty('reason', 'unsupported')
    provider.steer = vi.fn().mockResolvedValue({ value: true })
    expect(await call(native.steer, { ...input, runId: 'other' }, a)).toHaveProperty('reason', 'wrong-run')
    expect(await call(native.steer, input, a)).toEqual({ value: true })
    expect(provider.steer).toHaveBeenCalledOnce()
    const notify = attached.mock.calls[0]![1]
    notify({ ...input, kind: 'steered', sequence: 3 })
    const reopened = setup('wait', data)
    const snapshot = await reopened.call(native.snapshot, sessionId, reopened.a)
    if ('reason' in snapshot) throw Error(snapshot.reason)
    expect(snapshot.value.history[0]?.events).toContainEqual({ ...input, kind: 'steered', sequence: 3 })
    const question = setup('question')
    const pending = await question.call(native.start, await question.open(), question.a)
    if ('reason' in pending || pending.value.snapshot.phase !== 'active') throw Error('Rückfrage fehlt')
    const state = pending.value.snapshot
    expect(
      await question.call(native.steer, { sessionId: state.sessionId, runId: state.runId, text: 'Später' }, question.a)
    ).toHaveProperty('reason', 'busy')
  })
})

it('weist einen überholten Reviewentwurf auch vor dem ersten Anbieteraufruf ab', async () => {
  const { call, open, provider, a } = setup()
  const draft = await open()
  const start = vi.spyOn(provider, 'start')
  expect(await call(native.start, { ...draft, expectedSequence: 1 }, a)).toEqual({ reason: 'busy' })
  expect(start).not.toHaveBeenCalled()
})

it('bindet die Fassung beim Öffnen und Sichern an dasselbe PR-Formular', async () => {
  const { sessions, a, call } = setup()
  const save = vi.spyOn(sessions, 'composerDraft').mockReturnValue({ value: null })
  const open = vi.spyOn(sessions, 'open')
  const composer = 'pr:5'
  await call(native.composerDraft, { composer }, a)
  await call(native.open, { providerId: 'fake', composer, revision: 'A' }, a)
  expect(save.mock.calls[0]?.[1]).toBe(composer)
  expect(open.mock.calls[0]?.[5]).toMatchObject({ composer, revision: 'A' })
})

it('behält den Entwurfsschlüssel nach Neuladen und Schließen vor dem nächsten Formularaufruf', async () => {
  const { sessions, a, b, call, scopes } = setup()
  const read = vi.spyOn(sessions, 'composerDraft').mockReturnValue({ value: null })
  const composer = 'pr:5'
  await call(native.composerDraft, { composer }, a)
  scopes.endScopeOf(a, 'reload')
  scopes.scopeOf(a)
  scopes.endScopeOf(a)
  await call(native.composerDraft, { composer }, b)
  expect(read.mock.calls.map(([, key]) => key)).toEqual([composer, composer])
})
