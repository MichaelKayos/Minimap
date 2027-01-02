import { sessionReaders, pluginCalls } from '@tests/fakes/session-readers'
import { dataFolderWorld } from '@tests/files/data-folder-world'
import { firstOf } from '@tests/support/stream-reader'
import { nativeFolderFiles } from '@src/shared/agent-api/operations/native-preflight'
import { preflightHandlers } from '@src/main/agent-api/sessions/preflight'
/** Das echte Register hinter dem Tor ohne Fenster, mit zwei Umgebungen. */
import { sessionCommands } from '@src/main/agent-api/sessions/commands'
import { sessionsStart, sessionsEnd, sessionsRename } from '@src/shared/agent-api/operations/manage-sessions'
import { expect, it, vi } from 'vitest'
import { createAgentApiGate } from '@src/main/agent-api'
import { sessionHandlers, type SessionReaders } from '@src/main/agent-api/sessions/handlers'
import { createSessionRegister } from '@src/main/sessions'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { sessionsList, sessionsGet, sessionsRead, sessionsWatch } from '@src/shared/agent-api/operations/read-sessions'
import { absolutePath } from '@src/shared/brands'
import type { SessionRecord } from '@src/shared/sessions/session-record'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'
import { codex, ownAgent, owner, U } from '@tests/support/agent-api-example'

function setup(hidden = new Set<ReturnType<typeof sid>>()) {
  const { appData } = memoryAppData()
  const register = createSessionRegister(storedFile(appData, APP_FILES.sessionRegister), { error: vi.fn() })
  const history = vi.fn<SessionReaders['history']>().mockResolvedValue([])
  const readHidden = vi.fn(async () => hidden)
  const gate = createAgentApiGate({
    operations: [sessionsList, sessionsGet, sessionsRead, sessionsWatch] as const,
    handlers: sessionHandlers({ register, history, hidden: readHidden, refresh: async () => {} }),
    access: {
      check: () => ({ ok: true, level: 'see' }),
      peek: () => ({ ok: true, level: 'see' }),
      onChange: () => ({ dispose() {} })
    }
  })
  const call = (operation: string, input: unknown) => gate.answer({ operation, input, caller: codex, folder: U })
  const start = (id: string, environment = U, origin: SessionRecord['origin'] = { source: 'app' }) =>
    register.start({
      handle: sid(id),
      place: { environment, cwd: environment },
      provider: 'claude',
      kind: 'native',
      holder: 'core',
      origin
    })
  return { register, history, gate, call, start, readHidden }
}

it('grenzt Liste, Kennung und Verlauf auf den Ordner ein und blättert nach dem Filter', async () => {
  const { start, call, history, register } = setup()
  start('b')
  start('a')
  start('foreign', absolutePath('/v'))
  register.background(sid('term'), U, U)
  const filter = { origin: 'app', kind: 'native', provider: 'claude', limit: 1 }
  expect(await call('sessions.list', filter)).toMatchObject({ value: { sessions: [{ id: 'a' }], cursor: 'a' } })
  expect(await call('sessions.list', { ...filter, cursor: 'a' })).toMatchObject({ value: { sessions: [{ id: 'b' }] } })
  for (const operation of ['sessions.get', 'sessions.read'])
    expect(await call(operation, { session: 'foreign' })).toEqual({ reason: 'not-found' })
  expect(history).not.toHaveBeenCalled()
})

it('nimmt Einzelturns vor dem Blättern aus der Liste und behält automatische Gespräche', async () => {
  const { start, register, call } = setup()
  start('a', U, { automatic: true, singleTurn: 'review' })
  start('b', U, { automatic: true, singleTurn: 'inbox' })
  register.finish(sid('b'), 'exited')
  start('c', U, { automatic: true })
  const list = await call('sessions.list', { kind: 'native', limit: 1 })
  expect(list).toMatchObject({ value: { sessions: [{ id: 'c', automatic: true }] } })
  expect(list).not.toHaveProperty('value.cursor')
  expect(register.snapshot().records).toHaveLength(3)
})

it('lässt Einzelturns aus Stand und Änderungen des Sessionstroms heraus', async () => {
  const { start, register, gate } = setup()
  start('vorher', U, { automatic: true, singleTurn: 'autopilot' })
  start('chat')
  const stream = await gate.subscribe({ operation: 'sessions.watch', input: {}, caller: codex, folder: U })
  if ('reason' in stream) throw new Error(stream.reason)
  const reader = stream[Symbol.asyncIterator]()
  try {
    expect.soft(await reader.next()).toMatchObject({ value: { snapshot: [{ id: 'chat' }] } })
    register.finish(sid('vorher'), 'exited')
    start('neu', U, { automatic: true, singleTurn: 'thought' })
    register.finish(sid('neu'), 'failed')
    register.finish(sid('chat'), 'closed')
    expect(await reader.next()).toMatchObject({ value: { change: { id: 'chat', lifecycle: 'ended' } } })
  } finally {
    await reader.return?.()
  }
})

it('liefert erst den Stand und dann Start und Ende nur aus dem eigenen Ordner', async () => {
  const { gate, register, start } = setup()
  start('a')
  const stream = await gate.subscribe({ operation: 'sessions.watch', input: {}, caller: codex, folder: U })
  if ('reason' in stream) throw new Error(stream.reason)
  const reader = stream[Symbol.asyncIterator]()
  expect(await reader.next()).toMatchObject({ value: { snapshot: [{ id: 'a' }] } })
  start('foreign', absolutePath('/v'))
  start('b')
  register.finish(sid('b'), 'closed')
  expect(await reader.next()).toMatchObject({ value: { change: { id: 'b', lifecycle: 'starting' } } })
  expect(await reader.next()).toMatchObject({ value: { change: { id: 'b', lifecycle: 'ended' } } })
  await reader.return?.()
})

it.each(['native', 'terminal'] as const)(
  'liest für %s die aktuelle Kennung und begrenzt Anzahl und Länge',
  async (kind) => {
    const { start, register, history, call } = setup()
    if (kind === 'native') start('a')
    else register.background(sid('a'), U, U)
    register.moved(sid('a'), sid('next'))
    const input = { session: 'a', limit: 1, length: 3 }
    expect(await call('sessions.read', input)).toEqual({ reason: 'no-history' })
    history.mockResolvedValue([
      { kind: 'message', role: 'user', text: 'Frage' },
      { kind: 'message', role: 'assistant', text: 'Antwort' }
    ])
    expect(await call('sessions.read', input)).toMatchObject({
      value: { more: true, entries: [{ role: 'assistant', text: 'Ant', truncated: true }] }
    })
    expect(history).toHaveBeenCalledWith(U, 'next', kind)
  }
)

it.each([codex, ownAgent])(
  'verlangt control und sperrt fremde Quellen, externe Enden und Eingabe für $kind',
  async (caller) => {
    const { register, start, history } = setup()
    const commands = { start: vi.fn(), edit: vi.fn() }
    const operations = [sessionsStart, sessionsEnd, sessionsRename] as const
    expect(operations.map((op) => op.access)).toEqual(['control', 'control', 'control'])
    const gate = createAgentApiGate({
      operations,
      handlers: sessionCommands({ register, history, commands, refresh: async () => {} }),
      access: { check: () => ({ ok: true, level: 'control' }), peek: () => ({ ok: true, level: 'control' }) }
    })
    const call = (operation: string, input: unknown) => gate.answer({ operation, input, caller, folder: U })
    const denied = createAgentApiGate({
      operations,
      handlers: sessionCommands({ register, history, commands, refresh: async () => {} }),
      access: { check: () => ({ reason: 'access-pending', askable: false }) }
    })
    expect(
      await denied.answer({
        operation: 'sessions.start',
        caller,
        input: { kind: 'terminal', provider: 'codex', prompt: 'hi' },
        folder: U
      })
    ).toEqual({ reason: 'access-pending' })
    start('foreign', absolutePath('/v'))
    register.background(sid('cli'), U, U)
    expect(await call('sessions.start', { kind: 'native', provider: 'codex' })).toEqual({ reason: 'no-history' })
    expect(await call('sessions.start', { kind: 'native', provider: 'codex', source: 'foreign' })).toEqual({
      reason: 'not-found'
    })
    expect(await call('sessions.end', { session: 'cli' })).toEqual({ reason: 'not-owner' })
    expect(await call('sessions.rename', { session: 'cli', name: 'Plan' })).toEqual({ reason: 'not-owner' })
    expect(commands.edit).not.toHaveBeenCalled()
    expect(commands.start).not.toHaveBeenCalled()
    register.change(sid('cli'), { origin: { source: 'app', catalogStart: true } })
    commands.edit.mockResolvedValue({ ok: true, value: { session: 'cli' } })
    expect(await call('sessions.end', { session: 'cli' })).toMatchObject({ value: { session: 'cli' } })
    expect(commands.edit).toHaveBeenCalledOnce()
  }
)

it('liefert von zuletzt geöffneten Ordnern nur die mit Leserecht und keine fremden Zähler', async () => {
  const { register } = setup()
  const gate = createAgentApiGate({
    operations: [sessionsList] as const,
    handlers: {
      'sessions.list': sessionHandlers({
        register,
        history: async () => [],
        refresh: async () => {},
        overviews: async () => ({ [U]: { count: 1 }, '/privat': { count: 999 } }),
        sees: (_, path) => path === U
      })['sessions.list']
    },
    access: { check: () => ({ ok: true, level: 'see' }), peek: () => ({ ok: true, level: 'see' }) }
  })
  const result = await gate.answer({ operation: 'sessions.list', input: { overviews: true }, caller: codex, folder: U })
  expect(result).toMatchObject({ value: { overviews: [{ folder: U, count: 1 }] } })
  expect(JSON.stringify(result)).not.toContain('privat')
})

it('liefert lokale Listen und ungekürzte Einträge nur an das Fenster der Umgebung', async () => {
  const { register, start } = setup()
  start('test')
  const list = vi.fn(async () => ({ revision: 17, sessions: [] }))
  const history = async () => [{ kind: 'message' as const, role: 'user' as const, text: 'Hallo' }]
  const gate = createAgentApiGate({
    operations: [sessionsList, sessionsRead, sessionsWatch, sessionsGet] as const,
    handlers: sessionHandlers({ register, list, history, refresh: async () => {} }),
    access: { check: () => ({ ok: true, level: 'see' }), peek: () => ({ ok: true, level: 'see' }) }
  })
  const input = { details: true, limit: 1 }
  expect(await gate.answer({ operation: 'sessions.list', input, caller: codex })).not.toHaveProperty('value.list')
  expect(list).not.toHaveBeenCalled()
  expect(await gate.forWindow.answer({ operation: 'sessions.list', input, caller: owner })).toHaveProperty(
    'value.list.revision',
    17
  )
  expect(list).toHaveBeenCalledWith(U)
  const read = { operation: 'sessions.read', input: { ...input, session: 'test', length: 1 } }
  const brief = await gate.answer({ ...read, caller: codex })
  expect(brief).toMatchObject({ value: { entries: [{ text: 'H', truncated: true }] } })
  expect(brief).not.toHaveProperty('value.history')
  expect(await gate.forWindow.answer({ ...read, caller: owner })).toHaveProperty('value.history', await history())
})

it('blendet fremd verwaltete Terminals in Liste, Stand und Änderungen gleich aus', async () => {
  const hidden = new Set([sid('alt')])
  const { gate, register, start, call } = setup(hidden)
  register.background(sid('alt'), U, U)
  expect(await call('sessions.list', {})).toMatchObject({ value: { sessions: [] } })
  const stream = await gate.subscribe({ operation: 'sessions.watch', input: {}, caller: codex, folder: U })
  if ('reason' in stream) throw new Error(stream.reason)
  const reader = stream[Symbol.asyncIterator]()
  expect(await reader.next()).toMatchObject({ value: { snapshot: [] } })
  hidden.add(sid('neu'))
  register.background(sid('neu'), U, U)
  start('sichtbar')
  expect(await reader.next()).toMatchObject({ value: { change: { id: 'sichtbar' } } })
  await reader.return?.()
})

it('liefert einer Erweiterung keine Fensterdaten, fremden Ordner oder geschützten Dateien', async ({
  onTestFinished
}) => {
  const world = await dataFolderWorld('above', { 'privat.md': 'Inhalt' })
  onTestFinished(() => world.dispose())
  const { environment, files } = world
  const parts = {
    ...sessionReaders(environment, [world.entry('privat.md')]),
    files,
    overviews: async () => ({ '/fremd': { count: 4 } })
  }
  const operations = [sessionsList, sessionsRead, sessionsWatch, nativeFolderFiles] as const
  const gate = createAgentApiGate({
    operations,
    ...pluginCalls(...operations.map((op) => op.id)),
    handlers: { ...sessionHandlers(parts), ...preflightHandlers(parts) },
    access: { check: vi.fn(), peek: vi.fn(), onChange: () => ({ dispose() {} }) }
  })
  const plugin = gate.forExtension('demo')
  const call = (op: string, input: object) => plugin.call(op, input, { environment })
  expect(await call('native.folder-files', { provider: 'codex' })).toMatchObject({ value: { result: [] } })
  expect(await call('sessions.read', { session: 's1', snapshot: true })).toHaveProperty('reason', 'not-found')
  const history = await call('sessions.read', { session: 's1', details: true })
  expect(history).toHaveProperty('value.entries')
  expect(history).not.toHaveProperty('value.history')
  const list = await call('sessions.list', { details: true, overviews: true })
  expect(list).toMatchObject({ value: { overviews: [] } })
  const watched = await firstOf((signal) =>
    plugin.subscribe('sessions.watch', { native: true, details: true }, { environment, signal })
  )
  expect(watched).toMatchObject({ snapshot: [{ kind: 'native' }] })
})

it('beendet den Strom sichtbar, wenn eine Änderung nicht auf Ausblendung geprüft werden kann', async () => {
  const { gate, register, readHidden } = setup()
  const stream = await gate.subscribe({ operation: 'sessions.watch', input: {}, caller: codex, folder: U })
  if ('reason' in stream) throw Error(stream.reason)
  const reader = stream[Symbol.asyncIterator]()
  await reader.next()
  readHidden.mockRejectedValueOnce(Error('offline'))
  register.background(sid('neu'), U, U)
  expect(await reader.next()).toMatchObject({ value: { reason: 'operation-failed' } })
  await reader.return?.()
})

it('gibt nur dem Fenster das ganze Gespräch und kennt für eine Shell keinen Verlauf', async () => {
  const conversation = {
    snapshot: {
      sessionId: '00000000-0000-4000-8000-000000000001',
      providerId: 'codex',
      threadId: 'faden',
      accountId: 'konto',
      sequence: 0,
      phase: 'free',
      lastRun: null
    },
    history: []
  }
  const readers = sessionReaders(U)
  const found = vi.fn((): unknown => ({ value: { entry: { conversation } } }))
  const parts = { ...readers, native: () => ({ ...readers.native(), find: found }) } as unknown as SessionReaders
  const gate = createAgentApiGate({
    operations: [sessionsList, sessionsGet, sessionsRead, sessionsWatch] as const,
    handlers: sessionHandlers(parts),
    access: {
      check: () => ({ ok: true, level: 'see' }),
      peek: () => ({ ok: true, level: 'see' }),
      onChange: () => ({ dispose() {} })
    }
  })
  const input = { session: 's1', snapshot: true }
  const read = (more: object) => gate.forWindow.answer({ operation: 'sessions.read', caller: owner, ...more, input })
  expect(await read({})).toMatchObject({ value: { entries: [], conversation } })
  found.mockReturnValueOnce({ reason: 'missing' })
  expect(await read({})).toEqual({ reason: 'not-found' })
  expect(await gate.answer({ operation: 'sessions.read', caller: codex, folder: U, input })).toEqual({
    reason: 'not-found'
  })
  const shell = { terminalId: 't', environment: U, cwd: U, provider: 'shell', kind: 'shell', owner: 'w' } as const
  readers.register.terminal({ ...shell, handle: sid('konsole') })
  expect(
    await gate.answer({ operation: 'sessions.read', caller: codex, folder: U, input: { session: 'konsole' } })
  ).toEqual({ reason: 'no-history' })
})
