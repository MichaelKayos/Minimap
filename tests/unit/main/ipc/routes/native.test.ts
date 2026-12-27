import { describe, expect, it, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { setup, page } from './native-harness'
import { parse } from 'valibot'
import { sid } from '@tests/fakes/session-id'
import { absolutePath } from '@src/shared/brands'
import { actionId as actionIdSchema } from '@src/shared/sessions/native-values'
describe('Native Sessions am Router', () => {
  it('bindet auch nach Neustart an denselben Anbieter und sperrt die CLI-ID für das Terminal', async () => {
    const { open, call, a, sessions, data } = setup('complete')
    const first = await open()
    const result = await call(native.open, { providerId: 'claude', folder: 'root' }, a)
    if ('reason' in result) throw Error(result.reason)
    const { sessionId } = result.value.snapshot
    const { sessions: targets } = await call(native.overview, undefined, a)
    expect(targets.find((target) => target.id === first.sessionId)?.providerId).toBe('fake')
    expect(targets.find((target) => target.id === sessionId)?.providerId).toBe('claude')
    expect(sessions.claudeIds()).toEqual([sessionId])
    // Führt die App die Session eines weiteren Kontos unter eigenem Namen, gilt die Sperre diesem (mehrere-konten/03).
    expect(sessions.claudeIds((account, id) => sid(account + id))).toEqual(['claude' + sessionId])
    sessions.dispose()
    const next = setup('complete', data)
    const wrong = vi.spyOn(next.provider, 'resume')
    const resume = vi.spyOn(next.claude, 'resume')
    expect(await next.call(native.resume, sessionId, next.a)).toHaveProperty('value.snapshot.providerId', 'claude')
    expect(resume).toHaveBeenCalledOnce()
    expect(wrong).not.toHaveBeenCalled()
    expect(next.sessions.claudeIds()).toEqual([sessionId])
  })
  it('fragt die Claude-CLI nur nach ihrem Zustand und leitet keine Anmeldung ein', async () => {
    const { call, provider, claude, a } = setup()
    const login = vi.spyOn(claude, 'signIn')
    const other = vi.spyOn(provider, 'connection')
    expect(await call(native.connection, 'claude', a)).toHaveProperty('state', 'ready')
    expect(await call(native.signIn, 'claude', a)).toHaveProperty('reason', 'unsupported')
    expect(await call(native.signOut, 'claude', a)).toHaveProperty('reason', 'unsupported')
    expect(login).not.toHaveBeenCalled()
    expect(other).not.toHaveBeenCalled()
  })
  it('schützt laufende Aufträge auch vor dem Abmelden in einer anderen Umgebung', async () => {
    const { a, other, provider, open, call } = setup()
    const draft = await open()
    const signOut = vi.spyOn(provider, 'signOut')
    await call(native.start, draft, a)
    expect(await call(native.signOut, 'fake', other)).toMatchObject({ reason: 'busy' })
    expect(signOut).not.toHaveBeenCalled()
    expect(await call(native.close, draft.sessionId, a)).toEqual({ reason: 'busy' })
    expect(await call(native.deleteHistory, draft.sessionId, a)).toEqual({ reason: 'busy' })
  })
  it('trennt das Beenden vom lokalen Löschen und schützt offene Felder anderer Fenster', async () => {
    const { a, b, other, provider, data, open, call, send } = setup('complete')
    const draft = await open()
    const id = draft.sessionId
    await call(native.start, draft, a)
    const close = vi.spyOn(provider, 'close')
    expect(await call(native.close, id, a)).toEqual({ value: true })
    expect(close).toHaveBeenCalledOnce()
    expect(await call(native.snapshot, id, b)).toMatchObject({
      value: { snapshot: { phase: 'ended' }, history: [{ prompt: draft.prompt }] }
    })
    expect(await call(native.deleteHistory, id, other)).toEqual({ reason: 'missing' })
    expect(await call(native.deleteHistory, id, a)).toEqual({ reason: 'busy' })
    send(native.unsubscribe, id, b)
    vi.spyOn(data, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
    expect(await call(native.deleteHistory, id, a)).toEqual({ reason: 'storage' })
    expect(await call(native.deleteHistory, id, a)).toEqual({ value: true })
    expect(close).toHaveBeenCalledOnce()
    expect(await setup('wait', data).call(native.list, undefined, a)).toEqual({ value: [] })
  })
  it('holt bei Lesefehlern die Übersicht erneut und beendet nach Neustart ohne Anbieter', async () => {
    const { a, data, open } = setup()
    const { sessionId } = await open()
    const again = setup('wait', data)
    vi.spyOn(data, 'read')
      .mockReturnValueOnce({ ok: false, reason: 'corrupt' })
      .mockReturnValueOnce({ ok: false, reason: 'unsupported-version' })
    expect(await again.call(native.overview, undefined, a)).toMatchObject({ reason: 'corrupt' })
    expect(await again.call(native.overview, undefined, a)).toMatchObject({ reason: 'unsupported-version' })
    expect(await again.call(native.overview, undefined, a)).toMatchObject({ sessions: [{ id: sessionId }] })
    const close = vi.spyOn(again.provider, 'close')
    expect(await again.call(native.close, sessionId, a)).toEqual({ value: true })
    expect(close).not.toHaveBeenCalled()
    expect(await again.call(native.list, undefined, a)).toMatchObject({ value: [{ phase: 'ended' }] })
  })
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
  let allowed = true
  const { a, b, call, provider } = setup('wait', nativeAppData(), () => allowed)
  let done!: () => void
  const finish = new Promise<void>((resolve) => {
    done = resolve
  })
  provider.signIn = vi.fn(async () => {
    await finish
    return provider.connection()
  })
  const cancel = vi.spyOn(provider, 'cancelSignIn')
  const signing = call(native.signIn, 'fake', a)
  await vi.waitFor(() => expect(provider.signIn).toHaveBeenCalledOnce())
  allowed = false
  await call(native.cancelSignIn, 'fake', b)
  expect(cancel).not.toHaveBeenCalled()
  await call(native.cancelSignIn, 'fake', a)
  expect(cancel).toHaveBeenCalledOnce()
  done()
  await signing
})
it('liefert die Erlaubnis für die Session nur mit dem Snapshot aus dem Speicher, nie aus dem Verlauf', async () => {
  const { a, b, open, call, sessions, data } = setup('complete')
  const draft = await open()
  expect(await call(native.snapshot, draft.sessionId, a)).not.toHaveProperty('value.grants')
  const found = sessions.find(absolutePath('/root'), draft.sessionId)
  if ('reason' in found) throw Error(found.reason)
  vi.spyOn(found.value, 'grants').mockReturnValue([{ kind: 'file' }])
  expect(await call(native.snapshot, draft.sessionId, a)).toMatchObject({ value: { grants: [{ kind: 'file' }] } })
  expect(await call(native.snapshot, draft.sessionId, b)).toMatchObject({ value: { grants: [{ kind: 'file' }] } })
  expect(JSON.stringify(data.read('native-sessions.json'))).not.toMatch(/grant/i)
})
