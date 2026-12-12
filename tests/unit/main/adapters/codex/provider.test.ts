import { it, expect, vi } from 'vitest'
import * as v from 'valibot'
import { nativeOpen, nativeStart, nativeAnswer } from '@src/shared/sessions/native-provider'
import { applyNativeEvent, nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { createNativeSessions } from '@src/main/sessions'
import { createCodex } from '@src/main/adapters/codex/provider'
import type { Pipe } from '@src/main/adapters/codex/process'
import { asObject } from '@src/shared/util/as-object'

const open = v.parse(nativeOpen, {
  sessionId: '9619764f-f1d9-4cd7-b875-572bc7b69a48',
  accountId: 'one',
  cwd: 'C:/code'
})
const config = { cwd: open.cwd, model: 'gpt-6.2-sol', profile: 'read-only', effort: 'low' }
const input = v.parse(nativeStart, { sessionId: open.sessionId, runId: 'one', prompt: 'Test', references: [], config })
function fixture() {
  const sent: Record<string, unknown>[] = []
  let notify!: (line: string) => void
  let end!: () => void
  const send = (method: string, params: unknown, id?: number) => notify(JSON.stringify({ method, params, id }))
  const pipe: Pipe = {
    close: vi.fn(),
    listen(line, finish) {
      notify = line
      end = finish
    },
    send(line) {
      const data = asObject(JSON.parse(line))
      sent.push(data)
      if (!data['id'] || !data['method']) return
      let result: unknown = {}
      if (data['method'] === 'model/list')
        result = {
          data: [
            {
              model: config.model,
              defaultReasoningEffort: 'low',
              supportedReasoningEfforts: [{ reasoningEffort: 'low' }]
            }
          ]
        }
      if (data['method'] === 'skills/list')
        result = {
          data: [
            {
              cwd: open.cwd,
              skills: [
                { name: 'example', enabled: true, path: 'C:/code/.agents/skills/example/SKILL.md' },
                { name: 'other', enabled: false, path: 'C:/code/.agents/skills/other/SKILL.md' }
              ]
            }
          ]
        }
      if (data['method'] === 'thread/start' || data['method'] === 'thread/resume')
        result = { thread: { id: 'thread', modelProvider: 'openai_chatgpt_plan' } }
      if (data['method'] === 'turn/start') result = { turn: { id: 'turn' } }
      notify(JSON.stringify({ id: data['id'], result }))
    }
  }
  return { pipe, sent, send, end: () => end() }
}
const bound = { threadId: 'thread', turnId: 'turn' }
function setup(approval = false) {
  const instances: ReturnType<typeof fixture>[] = []
  const events: NativeEvent[] = []
  const emit = (event: NativeEvent) => events.push(v.parse(nativeEvent, event))
  let token = 'opaque'
  const current = async () => ({ token, account: 'one' })
  const connect = vi.fn(async () => {
    const server = fixture()
    instances.push(server)
    return server.pipe
  })
  const provider = createCodex({
    access: {
      current,
      signIn: current,
      cancel: vi.fn(),
      signingIn: () => false,
      signOut: async () => ({ reason: 'signed-out' })
    },
    server: async () => ({ version: '0.175.0', connect }),
    version: 'version',
    models: async () => ({ value: [config.model] }),
    approval
  })
  return {
    provider,
    events,
    emit,
    latest: () => instances.at(-1)!,
    rotate: () => {
      token = 'new'
    }
  }
}

it('startet mit bestätigtem Anbieter, streamt und wartet nach dem Interrupt auf das Ende', async () => {
  const { provider, events, emit, latest } = setup()
  const result = await provider.open(open, emit)
  if ('reason' in result) throw new Error(result.reason)
  expect(await provider.start(input)).toEqual({ value: true })
  latest().send('item/agentMessage/delta', { ...bound, delta: 'Text' })
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'other', status: 'completed' } })
  await provider.interrupt(input)
  expect(events.map((e) => e.kind)).toEqual(['started', 'text-delta'])
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'interrupted' } })
  let state = result.value
  for (const event of events) {
    const next = applyNativeEvent(state, event)
    if ('reason' in next) throw new Error(next.reason)
    state = next
  }
  expect(state.lastRun?.result.kind).toBe('interrupted')
  expect(latest().sent.find((x) => x['method'] === 'turn/start')?.['params']).toMatchObject({
    model: config.model,
    effort: 'low',
    approvalPolicy: 'never',
    sandboxPolicy: { type: 'readOnly' }
  })
})

it('bindet nach Wechsel des Zugangs denselben Thread und ignoriert den alten Prozess', async () => {
  const { provider, events, emit, latest, rotate } = setup()
  await provider.open(open, emit)
  await provider.start(input)
  const old = latest()
  old.send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  rotate()
  expect(await provider.start(v.parse(nativeStart, { ...input, runId: 'two' }))).toEqual({ value: true })
  expect(latest().sent.find((x) => x['method'] === 'thread/resume')?.['params']).toMatchObject({ threadId: 'thread' })
  old.send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  latest().end()
  expect(events.map((e) => e.kind)).toEqual(['started', 'completed', 'started', 'connection-lost'])
})

it('zählt ein Fehlerereignis mit nachfolgendem Abschluss nicht als Erfolg', async () => {
  const { provider, events, emit, latest } = setup()
  await provider.open(open, emit)
  await provider.start(input)
  latest().send('error', { ...bound, error: { codexErrorInfo: 'usageLimitExceeded' } })
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  expect(events.at(-1)).toMatchObject({ kind: 'failed', reason: 'rate-limited' })
})

it('beantwortet eine gebundene Befehlsanfrage einmal und wartet auf die Auflösung', async () => {
  const { provider, events, emit, latest } = setup(true)
  await provider.open(open, emit)
  await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval' } }))
  latest().send(
    'item/commandExecution/requestApproval',
    { ...bound, itemId: 'cmd', command: 'git status', cwd: open.cwd },
    21
  )
  const request = events.at(-1)
  if (request?.kind !== 'requested') throw new Error('Anfrage fehlt')
  const { actionId, requestId, subject } = request.request
  const answer = v.parse(nativeAnswer, {
    actionId,
    requestId,
    subject,
    decision: 'approve',
    runId: input.runId,
    sessionId: open.sessionId
  })
  expect(await provider.answer({ ...answer, subject: 'changed' })).toEqual({ reason: 'wrong-request' })
  expect(await provider.answer(answer)).toEqual({ value: true })
  expect(await provider.answer(answer)).toEqual({ reason: 'wrong-request' })
  expect(events.at(-1)?.kind).toBe('requested')
  latest().send('serverRequest/resolved', { threadId: 'thread', requestId: 21 })
  expect(events.at(-1)).toMatchObject({ kind: 'resolved', decision: 'approve' })
})

it('übergibt einen zitierten Beitrag getrennt vom Auftrag', async () => {
  const { provider, emit, latest } = setup()
  await provider.open(open, emit)
  const quote = { kind: 'quote', text: 'Antwort' }
  expect(await provider.start(v.parse(nativeStart, { ...input, references: [quote] }))).toEqual({ value: true })
  expect(latest().sent.find((x) => x['method'] === 'turn/start')?.['params']).toMatchObject({
    input: [
      { type: 'text', text: JSON.stringify(quote) + '\n' },
      { type: 'text', text: input.prompt }
    ]
  })
})
it('bindet vor der Dateiantwort nur vorgeschlagene Ziele im Arbeitsordner', async () => {
  const { provider, emit, events, latest } = setup(true)
  await provider.open(open, emit)
  await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval' } }))
  const change = (id: number, path: string) => {
    const itemId = 'file-' + id
    latest().send('item/started', {
      ...bound,
      item: { type: 'fileChange', id: itemId, changes: [{ path, diff: '+x' }] }
    })
    latest().send('item/fileChange/requestApproval', { ...bound, itemId }, id)
  }
  change(77, '../outside')
  expect(latest().sent.at(-1)).toEqual({ id: 77, result: { decision: 'decline' } })
  change(78, 'file')
  expect(events.at(-1)).toMatchObject({ kind: 'requested', request: { kind: 'file', subject: 'file\n+x' } })
})

it('erkennt den Katalog und blockiert die ungeprüfte Ausführung', async () => {
  const { provider, emit, latest } = setup()
  expect(await provider.capabilities()).toMatchObject({
    value: { version: '0.175.0', models: [{ id: config.model, efforts: ['low'] }], profiles: ['read-only'] }
  })
  await provider.open(open, emit)
  expect(await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval' } }))).toEqual({
    reason: 'unsupported'
  })
  expect(latest().sent.some((data) => data['method'] === 'turn/start')).toBe(false)
})

it('setzt die ursprüngliche Bindung und Zählung beim Öffnen fort', async () => {
  const { provider, emit, events, latest } = setup()
  const first = await provider.open(open, emit)
  if ('reason' in first) throw new Error(first.reason)
  const threadId = first.value.threadId
  await provider.close(open.sessionId)
  expect(await provider.resume({ ...open, threadId, sequence: 11, lastRun: null }, emit)).toMatchObject({
    value: { threadId }
  })
  await provider.start(input)
  expect(events.at(-1)?.sequence).toBe(12)
  latest().send('turn/completed', { threadId, turn: { id: 'turn', status: 'failed' } })
  expect(events.at(-1)).toMatchObject({ kind: 'failed', sequence: 13 })
})

it.each(['not-installed', 'incompatible', 'not-entitled', 'signed-out', 'rate-limited', 'revoked'] as const)(
  'verhindert einen Start bei %s trotz API-Schlüssel',
  async (reason) => {
    const connect = vi.fn()
    const current = vi.fn(async () => ({
      reason: reason === 'not-installed' || reason === 'incompatible' ? ('signed-out' as const) : reason
    }))
    const provider = createCodex({
      access: { current, signIn: current, cancel: vi.fn(), signingIn: () => false, signOut: current },
      server: async () =>
        reason === 'not-installed' || reason === 'incompatible' ? { reason } : { version: '0.175.0', connect },
      version: 'version',
      models: vi.fn(),
      approval: false
    })
    vi.stubEnv('OPENAI_API_KEY', 'synthetic')
    try {
      expect(await provider.connection()).toMatchObject({ subscription: false, reason })
      expect(await provider.open(open, vi.fn())).toEqual({ reason })
      expect(connect).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllEnvs()
    }
  }
)

it('führt Text und bestätigtes Ende im selben Eintrag des nativen Registers', async () => {
  const { provider, latest } = setup()
  const sessions = createNativeSessions(
    {
      readChecked: () => ({ ok: true, value: undefined }),
      update: (_file, change) => {
        change(undefined)
      }
    },
    provider,
    fakeNativeFolders()
  )
  const opened = await sessions.open(open.cwd)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = sessions.find(open.cwd, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const started = await found.value.start({
    commandId: 'one',
    sessionId,
    prompt: 'Test',
    references: [],
    options: { model: config.model, profile: 'read-only', effort: 'low' }
  })
  expect(started).toMatchObject({ value: { snapshot: { sessionId, phase: 'active' } } })
  latest().send('item/agentMessage/delta', { ...bound, delta: 'Text' })
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  expect(found.value.replay(0)).toMatchObject({
    events: [
      { sessionId, kind: 'started' },
      { sessionId, kind: 'text-delta', text: 'Text' },
      { sessionId, kind: 'completed' }
    ]
  })
  expect(found.value.snapshot.lastRun?.result.kind).toBe('completed')
  sessions.dispose()
  provider.dispose()
})
it('führt einen fehlgeschlagenen Befehl getrennt von einer folgenden Dateiänderung', async () => {
  const { provider, events, emit, latest } = setup(true)
  await provider.open(open, emit)
  await provider.start(v.parse(nativeStart, { ...input, config: { ...config, profile: 'approval' } }))
  latest().send('item/completed', {
    ...bound,
    item: {
      id: 'cmd',
      type: 'commandExecution',
      command: 'npm test',
      cwd: open.cwd,
      status: 'failed',
      exitCode: 1,
      aggregatedOutput: 'test failed'
    }
  })
  latest().send('item/completed', {
    ...bound,
    item: { id: 'patch', type: 'fileChange', status: 'completed', changes: [{ path: 'app.ts', diff: '-a\n+b' }] }
  })
  expect(events.slice(1)).toMatchObject([
    {
      kind: 'tool',
      tool: {
        action: 'command',
        status: 'failed',
        target: 'npm test',
        exitCode: 1,
        output: { text: 'test failed', truncated: false }
      }
    },
    {
      kind: 'tool',
      tool: {
        action: 'file',
        status: 'completed',
        target: 'app.ts',
        provenance: 'provider',
        diff: { base: null, coverage: 'unknown', text: '-a\n+b' }
      }
    }
  ])
})

it('verweigert Befehle im Leseprofil und akzeptiert keine zusätzlichen Rechte', async () => {
  const { provider, emit, latest, events } = setup()
  await provider.open(open, emit)
  await provider.start(input)
  latest().send(
    'item/commandExecution/requestApproval',
    { ...bound, itemId: 'cmd', command: 'git status', cwd: open.cwd },
    21
  )
  expect(latest().sent.at(-1)).toEqual({ id: 21, result: { decision: 'decline' } })
  latest().send('item/fileChange/requestApproval', { ...bound, itemId: 'patch' }, 22)
  expect(latest().sent.at(-1)).toEqual({ id: 22, result: { decision: 'decline' } })
  expect(events.map((e) => e.kind)).toEqual(['started'])
})

it('aktiviert nur den geprüften Skill im expliziten Auftrag und belässt das Leseprofil', async () => {
  const { provider, emit, latest } = setup()
  await provider.open(open, emit)
  expect(await provider.skills?.(open.sessionId)).toEqual({ value: ['example'] })
  expect(latest().sent.some((item) => item['method'] === 'turn/start')).toBe(false)
  const start = (id: string) =>
    provider.start(
      v.parse(nativeStart, {
        ...input,
        references: [
          { kind: 'skill', id },
          { kind: 'file', entry: 'code.ts' }
        ],
        contents: [{ index: 1, text: 'hello' }]
      })
    )
  expect(await start('other')).toEqual({ reason: 'unsupported' })
  expect(await start('example')).toEqual({ value: true })
  expect(latest().sent.find((item) => item['method'] === 'turn/start')?.['params']).toMatchObject({
    approvalPolicy: 'never',
    sandboxPolicy: { type: 'readOnly' },
    input: [
      { type: 'text', text: expect.stringContaining('hello') },
      { type: 'text', text: '$example Test' },
      { type: 'skill', name: 'example', path: 'C:/code/.agents/skills/example/SKILL.md' }
    ]
  })
})
