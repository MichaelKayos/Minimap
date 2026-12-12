import { it, expect, vi } from 'vitest'
import * as v from 'valibot'
import { nativeOpen, nativeStart, nativeAnswer } from '@src/shared/sessions/native-provider'
import { applyNativeEvent, nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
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
