import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { native } from '@src/shared/contract/native'
import { absolutePath } from '@src/shared/brands'
import { nativeChangesResult } from '@src/shared/sessions/native-changes'
import { teamPrompt } from '@src/shared/sessions/native-team'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { setup } from './native-harness'

it('verlangt eine eigene Schreibreservierung und startet keinen zweiten Schreiber', async () => {
  const folders = fakeNativeFolders()
  const claim = folders.claim
  let writer = false
  folders.claim = async (root, key, writing) => {
    if (writing && writer) return { reason: 'busy' }
    const reply = await claim(root, key, writing)
    if (writing && 'value' in reply) {
      writer = true
      reply.value.dispose = () => {
        writer = false
      }
    }
    return reply
  }
  const { call, launch, a, claude } = await arrange(setup('wait', undefined, undefined, undefined, undefined, folders))
  vi.spyOn(claude, 'capabilities').mockResolvedValue({
    value: {
      version: '1',
      profiles: ['read-only', 'approval'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      features: {
        sandbox: 'confirmed',
        stream: 'confirmed',
        'file-approval': 'confirmed',
        'command-approval': 'confirmed'
      }
    }
  })
  const start = vi.spyOn(claude, 'start')
  const task = { ...launch, options: { ...launch.options, profile: 'approval' as const } }
  expect(await call(native.teamLaunch, task, a)).toHaveProperty('value')
  expect(await call(native.teamLaunch, { ...task, id: 'second' }, a)).toEqual({ reason: 'folder-busy' })
  expect(start).toHaveBeenCalledTimes(1)
  expect(start.mock.calls[0]?.[0].config.shell).toBeUndefined()
})

async function arrange(test: ReturnType<typeof setup>) {
  const { call, open, a, sessions } = test
  const { sessionId, options } = await open()
  await call(native.snapshot, sessionId, a)
  await call(native.resume, sessionId, a)
  const source = sessions.find(absolutePath('/root'), sessionId)
  if ('reason' in source) throw Error(source.reason)
  const launch = {
    sessionId,
    options,
    providerId: 'claude',
    accountId: 'local',
    goal: 'Prüfe die Anmeldung',
    kind: 'task' as const,
    id: 'example',
    folder: 'root',
    confirmed: true as const
  }
  return { ...test, source: source.value, launch, sessionId }
}

it('startet zwei getrennte Aufträge mit eigenen Rückfragen und unterbricht genau einen', async () => {
  const { call, sessionId, launch, a, provider, claude } = await arrange(setup('question'))
  const answer = vi.spyOn(claude, 'answer')
  const [one, two] = await Promise.all([
    call(native.teamLaunch, launch, a),
    call(native.teamLaunch, { ...launch, id: 'second', providerId: provider.id }, a)
  ])
  if ('reason' in one || 'reason' in two) throw Error('Auftrag abgelehnt')
  expect(one.value).not.toBe(two.value)
  const team = await call(native.team, sessionId, a)
  if ('reason' in team) throw Error(team.reason)
  expect(team.value.members).toHaveLength(2)
  expect(team.value.members.every((item) => item.state === 'waiting' && item.pending === 1)).toBe(true)
  const first = team.value.members.find((item) => item.sessionId === one.value)!
  expect(await call(native.interrupt, { sessionId: one.value, runId: first.runId! }, a)).toEqual({ value: true })
  const next = await call(native.team, sessionId, a)
  if ('reason' in next) throw Error(next.reason)
  expect(next.value.members.find((item) => item.sessionId === one.value)).toMatchObject({
    state: 'interrupted',
    pending: 0
  })
  expect(next.value.members.find((item) => item.sessionId === two.value)).toMatchObject({
    state: 'waiting',
    pending: 1
  })
  expect(answer).not.toHaveBeenCalled()
  expect(await call(native.team, one.value, a)).toMatchObject({ value: { parent: sessionId } })
})
it('behält Ergebnisse und startet nach einem Neustart den gleichen Auftrag kein zweites Mal', async () => {
  const { call, sessionId, launch, a, data, sessions } = await arrange(setup('complete'))
  const result = await call(native.teamLaunch, launch, a)
  expect(result).toHaveProperty('value')
  sessions.dispose()
  const next = setup('complete', data)
  const start = vi.spyOn(next.claude, 'start')
  await next.call(native.snapshot, sessionId, next.a)
  expect(await next.call(native.team, sessionId, next.a)).toMatchObject({
    value: { members: [{ state: 'completed', result: 'Hallo' }] }
  })
  expect(await next.call(native.teamLaunch, launch, next.a)).toEqual(result)
  expect(start).not.toHaveBeenCalled()
})
it('prüft Besitzer, Umgebung, Konto, Freigaben und Zugriffsrichtlinie vor dem Start', async () => {
  let permit = true
  const { call, launch, a, b, other, claude } = await arrange(
    setup('complete', undefined, (_, use) => !use.handoff || permit)
  )
  const start = vi.spyOn(claude, 'start')
  expect(await call(native.teamLaunch, launch, b)).toEqual({ reason: 'busy' })
  expect(await call(native.teamLaunch, launch, other)).toHaveProperty('reason')
  expect(await call(native.teamLaunch, { ...launch, accountId: 'changed' }, a)).toEqual({ reason: 'wrong-account' })
  expect(await call(native.teamLaunch, { ...launch, options: { ...launch.options, shell: true } }, a)).toEqual({
    reason: 'invalid-input'
  })
  expect(await call(native.teamLaunch, { ...launch, folder: 'deleted' }, a)).toHaveProperty('reason')
  permit = false
  expect(await call(native.teamLaunch, launch, a)).toEqual({ reason: 'permission-required' })
  expect(start).not.toHaveBeenCalled()
})
function sample(version: string) {
  return {
    value: parse(nativeChangesResult, {
      cwd: '/root',
      partial: false,
      turns: [],
      files: [
        {
          entry: 'a.ts',
          version,
          state: 'modified',
          origin: 'agent',
          actions: [],
          sequence: 5,
          before: 'one\ntwo\nthree',
          after: 'hello\ntwo\nprivate',
          hunks: [
            { start: 1, removed: ['one'], added: ['hello'] },
            { start: 3, removed: ['three'], added: ['private'] }
          ]
        }
      ]
    })
  }
}
it('schickt nur ausdrücklich gewählte und unveränderte Auszüge an den Leselauf', async () => {
  const { call, a, b, launch, source, sessionId, claude } = await arrange(setup('complete'))
  const changes = vi.spyOn(source, 'changes').mockResolvedValue(sample('v1'))
  const start = vi.spyOn(claude, 'start')
  const query = { sessionId, scope: 'session' as const }
  expect(await call(native.teamEvidence, query, b)).toEqual({ reason: 'busy' })
  const proof = await call(native.teamEvidence, query, a)
  if ('reason' in proof) throw Error(proof.reason)
  const selected = proof.value.items[0]!
  const input = { ...launch, kind: 'review' as const, evidence: { query, keys: [selected.key] } }
  expect(await call(native.teamLaunch, { ...input, options: { ...launch.options, profile: 'approval' } }, a)).toEqual({
    reason: 'invalid-input'
  })
  changes.mockResolvedValueOnce(sample('v2'))
  expect(await call(native.teamLaunch, input, a)).toEqual({ reason: 'invalid-input' })
  expect(start).not.toHaveBeenCalled()
  const result = await call(native.teamLaunch, input, a)
  expect(result).toHaveProperty('value')
  expect(start).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      prompt: teamPrompt(input.goal, [selected]),
      config: expect.objectContaining({ profile: 'read-only' }),
      references: []
    })
  )
  expect(start.mock.calls[0]?.[0].prompt).not.toContain('private')
})
it('prüft den Stand der Auszüge nach dem Öffnen des Zielchats erneut', async () => {
  const { call, a, launch, source, sessionId, claude } = await arrange(setup('complete'))
  const changes = vi.spyOn(source, 'changes').mockResolvedValue(sample('v1'))
  const start = vi.spyOn(claude, 'start')
  const query = { sessionId, scope: 'session' as const }
  const proof = await call(native.teamEvidence, query, a)
  if ('reason' in proof) throw Error(proof.reason)
  changes.mockResolvedValueOnce(sample('v1')).mockResolvedValueOnce(sample('v2'))
  expect(
    await call(
      native.teamLaunch,
      { ...launch, kind: 'review', evidence: { query, keys: [proof.value.items[0]!.key] } },
      a
    )
  ).toEqual({ reason: 'permission-required' })
  expect(start).not.toHaveBeenCalled()
  expect(await call(native.team, sessionId, a)).toMatchObject({ value: { members: [{ state: 'failed' }] } })
})

it('startet doppelte Anfragen nur einmal und zeigt keine späteren Antworten aus dem Kind', async () => {
  const { call, launch, a, claude, sessionId } = await arrange(setup('complete'))
  const start = vi.spyOn(claude, 'start')
  const [first, other] = await Promise.all([call(native.teamLaunch, launch, a), call(native.teamLaunch, launch, a)])
  expect(other).toHaveProperty('reason', 'busy')
  if ('reason' in first) throw Error(first.reason)
  expect(start).toHaveBeenCalledTimes(1)
  await call(
    native.start,
    { sessionId: first.value, commandId: 'private', prompt: 'Später', references: [], options: launch.options },
    a
  )
  expect(start).toHaveBeenCalledTimes(2)
  expect(await call(native.team, sessionId, a)).toMatchObject({
    value: { members: [{ result: 'Hallo', state: 'completed' }] }
  })
})
it('verliert das Ausgangsfenster die Kontrolle, wird der vorbereitete Auftrag nicht gestartet', async () => {
  const { call, launch, a, claude, sessionId, send } = await arrange(setup('complete'))
  const start = vi.spyOn(claude, 'start')
  const connection = claude.connection
  vi.spyOn(claude, 'connection').mockImplementationOnce(async () => {
    await send(native.unsubscribe, sessionId, a)
    return connection()
  })
  expect(await call(native.teamLaunch, launch, a)).toHaveProperty('reason')
  expect(start).not.toHaveBeenCalled()
})

it('startet bei unlesbaren Teambelegen keinen möglicherweise schon abgelehnten Auftrag', async () => {
  const { call, launch, a, claude, source, sessionId } = await arrange(setup('complete'))
  source.entry.teamUnreadable = true
  const start = vi.spyOn(claude, 'start')
  expect(await call(native.team, sessionId, a)).toEqual({ reason: 'storage' })
  expect(await call(native.teamLaunch, launch, a)).toEqual({ reason: 'storage' })
  expect(start).not.toHaveBeenCalled()
})

it('erkennt den belegten Fehlstart auch bei einem Abbruch vor dem Löschen des leeren Kindchats', async () => {
  const { call, launch, a, open, sessions, source, sessionId } = await arrange(setup('complete'))
  const child = await open()
  const found = sessions.find(absolutePath('/root'), child.sessionId)
  if ('reason' in found) throw Error(found.reason)
  const entry = found.value.entry
  entry.parentLink = { sessionId, id: launch.id, kind: 'task' }
  const result = await call(native.team, sessionId, a)
  if ('reason' in result || !result.value.members[0]) throw Error('Kind fehlt')
  const failed = {
    ...result.value.members[0],
    state: 'failed' as const,
    failure: 'permission-required' as const,
    unstarted: true as const
  }
  source.entry.failedTeam = [failed]
  expect(await call(native.teamLaunch, launch, a)).toEqual({ reason: 'permission-required' })
  source.entry.failedTeam = [{ ...failed, sessionId }]
  expect(await call(native.teamLaunch, launch, a)).toEqual({ value: child.sessionId })
})
