import { sessionReaders, pluginCalls } from '@tests/fakes/session-readers'
import { dataFolderWorld } from '@tests/files/data-folder-world'
import { firstOf, readStream } from '@tests/support/stream-reader'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createAgentApiGate } from '@src/main/agent-api'
import { turnHandlers } from '@src/main/agent-api/sessions/turns'
import {
  sessionsAnswer,
  sessionsSend,
  sessionsSteer,
  sessionsInterrupt,
  sessionsTimeline
} from '@src/shared/agent-api/operations/native-turns'
import { testSessionRegister } from '@tests/fakes/session-service'
import { createSessionEvents } from '@src/main/sessions/session-events'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { codex, ownAgent, owner, U } from '@tests/support/agent-api-example'
import { sid } from '@tests/fakes/session-id'
async function setup(mode: 'wait' | 'question' = 'wait') {
  const register = testSessionRegister(
    { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
    { error: vi.fn() }
  )
  const provider = fakeNativeProvider(mode)
  const sessions = createSessionEvents({ sessionRegister: register, sink: undefined, environments: () => [] })
  const native = testSessions(
    nativeAppData(),
    provider,
    fakeNativeFolders(),
    undefined,
    undefined,
    register.ownership,
    [],
    { sessions, sessionRegister: register }
  )
  const opened = await native.open(U)
  if ('reason' in opened) throw Error(opened.reason)
  const session = opened.value.snapshot.sessionId
  const gate = createAgentApiGate({
    operations: [sessionsAnswer, sessionsSend, sessionsSteer, sessionsInterrupt, sessionsTimeline] as const,
    handlers: turnHandlers({
      native: () => native,
      register,
      refresh: async () => {
        throw Error('Claude ist nicht erreichbar')
      },
      history: async () => []
    }),
    access: {
      check: () => ({ ok: true, level: 'control' }),
      peek: () => ({ ok: true, level: 'control' }),
      onChange: () => ({ dispose() {} })
    }
  })
  const call = (operation: string, extra: object = {}, other = false) =>
    gate.answer({ operation, input: { session, ...extra }, caller: other ? ownAgent : codex, folder: U })
  return { register, session, gate, call, provider, native }
}
it('unterbricht auch ohne erreichbare Fähigkeiten und wiederholt keinen zugestellten Auftrag', async () => {
  const { call, provider, session } = await setup()
  const send = vi.spyOn(provider, 'start')
  const input = { commandId: 'einmal', prompt: 'Hi', expectedSequence: 0 }
  expect(await call('sessions.send', input)).toMatchObject({ value: { session } })
  expect(await call('sessions.send', input)).toMatchObject({ value: { session } })
  expect(send).toHaveBeenCalledOnce()
  const caps = vi.spyOn(provider, 'capabilities').mockRejectedValue(Error('offline'))
  expect(await call('sessions.interrupt')).toMatchObject({ value: { session } })
  expect(caps).not.toHaveBeenCalled()
})

it('schützt fremde Läufe und liefert die Zeitleiste mit Wiedergabe ohne Fenster', async () => {
  const { gate, call, session } = await setup()
  expect(await call('sessions.send', { prompt: 'Hi', expectedSequence: 12 })).toEqual({ reason: 'stale' })
  expect(await call('sessions.send', { prompt: 'Hi' })).toMatchObject({ value: { session } })
  expect(await call('sessions.send', { prompt: 'Fremd' }, true)).toEqual({ reason: 'session-busy' })
  expect(await call('sessions.interrupt', {}, true)).toEqual({ reason: 'session-busy' })
  expect(await call('sessions.steer', { prompt: 'Hi', runId: 'other' })).toEqual({ reason: 'wrong-run' })
  const stream = await gate.subscribe({
    operation: 'sessions.timeline',
    input: { session, after: 1 },
    caller: codex,
    folder: U
  })
  if ('reason' in stream) throw Error(stream.reason)
  const reader = stream[Symbol.asyncIterator]()
  expect(await reader.next()).toMatchObject({
    value: { snapshot: { events: [{ sequence: 2, kind: 'text-delta', text: 'Hallo' }] } }
  })
  expect(await call('sessions.interrupt')).toMatchObject({ value: { session } })
  expect(await reader.next()).toMatchObject({ value: { change: { kind: 'interrupted' } } })
  await reader.return?.()
})
it('sagt, dass etwas fehlt, wenn die Stelle in einer zusammengefassten Antwort liegt (remote-control/371)', async () => {
  const { gate, session, native } = await setup()
  const found = native.find(U, sid(session))
  if ('reason' in found) throw Error(found.reason)
  const { conversation } = found.value.entry
  const text = (sequence: number) => ({ kind: 'text-delta', sessionId: sid(session), runId: 'r', sequence, text: 'x' })
  conversation.history.push({ commandId: 'c', prompt: 'Hi', events: [text(1), text(9)] as never })
  conversation.snapshot = { ...conversation.snapshot, sequence: 9 }
  const first = async (after: number) => {
    const stream = await gate.subscribe({
      operation: 'sessions.timeline',
      input: { session, after },
      caller: codex,
      folder: U
    })
    if ('reason' in stream) throw Error(stream.reason)
    const reader = stream[Symbol.asyncIterator]()
    const { value } = await reader.next()
    await reader.return?.()
    return value
  }
  expect(await first(4)).toMatchObject({ missed: true, snapshot: { events: [{ sequence: 9 }] } })
  for (const after of [0, 8, 9]) expect(await first(after)).not.toHaveProperty('missed')
})
it('schickt eine Datei mit Zugangsdaten nicht mit (agenten-zugriff/73)', async () => {
  const world = await dataFolderWorld('beside', { 'privat.md': 'x' }, { beside: { 'app/.env': 'TOKEN=GEHEIM' } })
  onTestFinished(world.dispose)
  const { environment, files } = world
  const gate = createAgentApiGate({
    operations: [sessionsSend] as const,
    handlers: turnHandlers({ ...sessionReaders(environment), files }),
    access: {
      check: () => ({ ok: true, level: 'control' }),
      peek: () => ({ ok: true, level: 'control' }),
      onChange: () => ({ dispose() {} })
    }
  })
  const caller = { ...codex, environment }
  const input = { session: 's1', prompt: 'Hi', references: [{ path: 'app/.env' }] }
  expect(await gate.answer({ operation: 'sessions.send', input, caller })).toEqual({ reason: 'credential-file' })
})
it('misst eine Datei zum Mitschicken ab dem Ordner der Session und ab der Umgebung (agenten-zugriff/73)', async () => {
  const { native, register, session } = await setup()
  const row = register.get(sid(session))!
  const environment = absolutePath(dirname(row.place.cwd))
  const credentials = vi.fn(async () => true)
  const caller = { ...codex, environment }
  const files = { dataFolder: { closed: async () => false, credentials } } as never
  const inFolder = { ...row, place: { ...row.place, environment } }
  const gate = createAgentApiGate({
    operations: [sessionsSend] as const,
    handlers: turnHandlers({
      ...sessionReaders(environment),
      files,
      native: () => ({ ...native, find: () => native.find(U, sid(session)) }),
      register: { ...register, get: () => inFolder }
    } as never),
    access: {
      check: () => ({ ok: true, level: 'control' }),
      peek: () => ({ ok: true, level: 'control' }),
      onChange: () => ({ dispose() {} })
    }
  })
  const input = { session, prompt: 'Hi', references: [{ path: 'fixtures/.env' }] }
  expect(await gate.answer({ operation: 'sessions.send', input, caller })).toEqual({ reason: 'credential-file' })
  const projects = [row.place.cwd, environment]
  expect(credentials).toHaveBeenCalledWith(join(row.place.cwd, 'fixtures/.env'), caller, { projects })
})
it('verweigert Verweise ohne Schutzprüfung und alle vier Operationen für ein Terminal', async () => {
  const { call, gate, register, provider } = await setup()
  const start = vi.spyOn(provider, 'start')
  expect(await call('sessions.send', { prompt: 'Hi', references: [{ path: 'privat' }] })).toEqual({
    reason: 'permission-required'
  })
  expect(start).not.toHaveBeenCalled()
  register.background(sid('cli'), U, U)
  for (const op of ['send', 'steer', 'interrupt'])
    expect(await call('sessions.' + op, { session: 'cli', ...(op !== 'interrupt' && { prompt: 'Hi' }) })).toEqual({
      reason: 'unsupported'
    })
  expect(
    await gate.subscribe({ operation: 'sessions.timeline', input: { session: 'cli' }, caller: codex, folder: U })
  ).toEqual({ reason: 'unsupported' })
})

it('lässt nur eine angebotene Antwort zu und weist auch den eigenen Agenten ab', async () => {
  const { session, call, native, provider, gate } = await setup('question')
  await call('sessions.send', { prompt: 'Hi' })
  const found = native.find(U, session)
  if ('reason' in found || found.value.snapshot.phase !== 'active') throw Error('Keine Frage')
  const input = {
    runId: found.value.snapshot.runId,
    requestId: 'q',
    actionId: 'a',
    subject: 'Weiter?',
    decision: 'reply',
    text: 'Ja'
  }
  const stream = await gate.subscribe({ operation: 'sessions.timeline', caller: codex, folder: U, input: { session } })
  if ('reason' in stream) throw Error(stream.reason)
  const reader = stream[Symbol.asyncIterator]()
  expect(await reader.next()).toMatchObject({
    value: {
      snapshot: {
        pending: [{ kind: 'question', subject: 'Weiter?', availableDecisions: expect.arrayContaining(['reply']) }]
      }
    }
  })
  await reader.return?.()
  const answer = vi.spyOn(provider, 'answer')
  expect(await call('sessions.answer', input, true)).toEqual({ reason: 'permission-required' })
  expect(await call('sessions.answer', { ...input, decision: 'approve', text: undefined })).toHaveProperty('reason')
  // Text und Entscheidung müssen zusammenpassen, bevor der Anbieter etwas erfährt.
  for (const wrong of [{ decision: 'approve' }, { text: undefined }])
    expect(await call('sessions.answer', { ...input, ...wrong })).toEqual({ reason: 'wrong-request' })
  expect(answer).not.toHaveBeenCalled()
  // Dieselbe Antwort doppelt teilt ihr Ergebnis, eine andere kommt zu spät; der Anbieter bekommt genau eine (364).
  const [first, again, other] = await Promise.all([
    call('sessions.answer', input),
    call('sessions.answer', input),
    call('sessions.answer', { ...input, text: 'Nein' })
  ])
  expect(first).toHaveProperty('value')
  expect(again).toEqual(first)
  expect(other).toHaveProperty('reason')
  expect(answer).toHaveBeenCalledOnce()
})

it('bindet die Optionen des Composers an das Fenster und übernimmt sie nie von einem Client', async () => {
  const { gate, session, native, provider } = await setup()
  const draft = {
    sessionId: session,
    commandId: 'composer',
    prompt: 'Frage',
    references: [],
    options: { model: 'm', profile: 'read-only' as const, effort: 'low' }
  }
  const windowTurn: import('@src/main/ports/session-turns').WindowTurn = {
    draft,
    run: (signal) => native.sendTurn(U, draft, { current: () => !signal.aborted })
  }
  const input = { session, commandId: draft.commandId, prompt: draft.prompt }
  const start = vi.spyOn(provider, 'start')
  try {
    expect(
      await gate.answer({ operation: 'sessions.send', caller: codex, input: { ...input, windowTurn } })
    ).toHaveProperty('reason', 'invalid-input')
    expect(start).not.toHaveBeenCalled()
    expect(
      await gate.forWindow.answer({ operation: 'sessions.send', caller: owner, input, windowTurn })
    ).toHaveProperty('value.session', session)
    expect(windowTurn.reply).toHaveProperty('value.snapshot.sessionId', session)
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ config: expect.objectContaining({ effort: 'low' }) }))
  } finally {
    native.dispose()
  }
})

it('zeigt Werkzeugdaten keinem Halter und die Freigabe nur extern mit Steuern', async ({ onTestFinished }) => {
  const world = await dataFolderWorld('above', { 'privat.md': 'Inhalt' })
  onTestFinished(() => world.dispose())
  const parts = sessionReaders(world.environment)
  parts.events.push({
    kind: 'tool',
    sequence: 1,
    runId: 'run',
    tool: {
      actionId: 'a',
      action: 'file',
      status: 'completed',
      provenance: 'provider',
      target: '/privat',
      output: { text: 'Inhalt', truncated: false }
    }
  })
  let level: 'see' | 'control' = 'see'
  const access = () => ({ ok: true as const, level })
  const gate = createAgentApiGate({
    operations: [sessionsTimeline] as const,
    handlers: turnHandlers({ ...parts, files: world.files }),
    access: { check: access, peek: access, onChange: () => ({ dispose() {} }) }
  })
  const read = async (caller: typeof codex | typeof ownAgent) =>
    firstOf((signal) =>
      gate.subscribe({
        operation: 'sessions.timeline',
        caller: { ...caller, environment: world.environment },
        signal,
        folder: world.environment,
        input: { session: 's1', details: true }
      })
    )
  const limited = {
    snapshot: {
      pending: [{ availableDecisions: [] }],
      events: [{ tool: { action: 'file', status: 'completed', actionId: 'a' } }]
    }
  }
  const seen = await read(codex)
  expect(seen).toMatchObject(limited)
  level = 'control'
  const agent = await read(ownAgent)
  expect(agent).toMatchObject(limited)
  const allowed = await read(codex)
  expect(allowed).toMatchObject({ snapshot: { pending: [{ choices: ['Privat'], change: { preview: 'Vorschau' } }] } })
  parts.decisions.splice(0, 1)
  expect(JSON.stringify(await read(codex))).not.toContain('Vorschau')
  parts.decisions.push('approve')
  const live = await readStream((signal) =>
    gate.subscribe({
      operation: 'sessions.timeline',
      caller: { ...codex, environment: world.environment },
      folder: world.environment,
      input: { session: 's1' },
      signal
    })
  )
  onTestFinished(() => live.stop())
  await live.next()
  parts.notifyRequest()
  expect(await live.next()).toMatchObject({ change: { request: { change: { preview: 'Vorschau' } } } })
  parts.request.subject = world.entry('privat.md')
  parts.notifyRequest()
  const hidden = await live.next()
  expect(hidden).toMatchObject({ change: { request: { availableDecisions: [] } } })
  expect(JSON.stringify([hidden, await read(codex)])).not.toMatch(/privat.md|Vorschau/)
  expect(JSON.stringify([agent, seen])).not.toMatch(/Privat|Vorschau|Plan/)
  expect(JSON.stringify([agent, seen, allowed])).not.toMatch(/privat|Inhalt|provenance/)
})

it('lässt eine Erweiterung weder den Datenordner mitsenden noch Freigaben beantworten', async ({ onTestFinished }) => {
  const world = await dataFolderWorld('above', { 'privat.md': 'Inhalt' })
  onTestFinished(() => world.dispose())
  const { environment, files } = world
  const parts = sessionReaders(environment)
  const gate = createAgentApiGate({
    ...pluginCalls(sessionsSend.id, sessionsAnswer.id),
    operations: [sessionsSend, sessionsAnswer] as const,
    handlers: turnHandlers({ ...parts, files }),
    access: { check: vi.fn() }
  })
  const plugin = gate.forExtension('demo')
  const session = 's1'
  expect(
    await plugin.call(
      sessionsSend.id,
      { session, prompt: 'Hi', references: [{ path: world.entry('privat.md') }] },
      { environment }
    )
  ).toHaveProperty('reason', 'permission-required')
  expect(
    await plugin.call(
      sessionsAnswer.id,
      { session, runId: 'run', actionId: 'a', requestId: 'r', subject: 'Plan', decision: 'approve' },
      { environment }
    )
  ).toHaveProperty('reason', 'permission-required')
})

it('behandelt einen generischen Fensteraufruf ohne Entwurf nicht als Profilwahl', async () => {
  const { gate, native, session } = await setup()
  const found = native.find(U, session)
  if ('reason' in found) throw Error(found.reason)
  const chosen = { profile: 'approval' as const, model: 'm', effort: 'low' }
  found.value.entry.ownerOptions = chosen
  const input = { session, prompt: 'Lies' }
  expect(await gate.forWindow.answer({ operation: 'sessions.send', caller: owner, input })).toHaveProperty(
    'value.session',
    session
  )
  expect(found.value.entry.ownerOptions).toEqual(chosen)
})
