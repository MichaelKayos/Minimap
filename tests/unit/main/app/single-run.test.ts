import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { memoryAppData } from '@tests/fakes/app-data'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { testSessionRegister } from '@tests/fakes/session-service'
import { beginTurn } from '@src/main/sessions'
import { accountTurns, createProviderPolicy } from '@src/main/providers'
import { collectTurn } from '@src/main/agent-inbox/turn-outcome'
import { ticketTurn } from '@src/main/sessions/ticket-turn'
import { readRoutineReply, readOnlyReply } from '@src/main/providers/read-only-reply'
import { runThought } from '@src/main/agents/thought'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { absolutePath } from '@src/shared/brands'
import { instanceId } from '@src/shared/sessions/provider-target'
import { turnInputSchema } from '@src/shared/agent-provider'
import type { AgentTurns } from '@src/main/ports/agent-provider'

const cwd = absolutePath('/projekt')
const account = parse(instanceId, 'claude')
const input = parse(turnInputSchema, {
  cwd,
  threadId: 't',
  agentId: 'a',
  deliveryId: 'd',
  runId: 'r',
  session: { kind: 'new', id: 's' },
  prompt: 'privater Text',
  capabilityProfile: 'read-only',
  deadline: 100
})
const decision = { kind: 'reply', body: 'Ja.' } as const
const reserve = () => ({ dispose: vi.fn() })
function setup() {
  const file = storedFile(memoryAppData().appData, APP_FILES.sessionRegister)
  const open = () => testSessionRegister(file, { error: vi.fn() })
  const book = open()
  const policy = createProviderPolicy(
    () => [],
    'posix',
    account,
    undefined,
    undefined,
    undefined,
    undefined,
    beginTurn(book)
  )
  const turns: AgentTurns = {
    async *startTurn(request) {
      expect(book.snapshot().records.at(-1)).toMatchObject({ lifecycle: 'live', activity: 'running' })
      yield { kind: 'session-bound', sessionId: request.session.id }
      yield { kind: 'result', decision }
    }
  }
  const standard = (source: 'thought' | 'assistant') =>
    accountTurns({ of: () => account }, () => ({ turns }), policy, source)
  const abort = new AbortController()
  return { file, book, open, policy, turns, standard, abort, signal: abort.signal }
}

it('erhält Antworten je Weg und speichert je Lauf nur seine Herkunft und sein Ende', async () => {
  const { book, open, policy, turns, standard, signal } = setup()
  expect(await collectTurn(policy.turns(turns, account), input, signal, vi.fn())).toMatchObject({ decision })
  expect(
    await ticketTurn(
      { turnsFor: (id) => policy.turns(turns, id, 'autopilot'), reserveTurn: reserve },
      cwd,
      'ticket',
      { folder: '', providerId: account, prompt: input.prompt },
      async () => true
    )
  ).toHaveProperty('sessionId')
  expect(
    await readOnlyReply(
      { provider: { turns: standard('assistant') }, lease: (_id, work) => work() },
      cwd,
      'studio',
      input.prompt,
      signal
    )
  ).toEqual({ body: decision.body })
  expect(
    await runThought(
      {
        connected: async () => true,
        turns: standard('thought'),
        reserve,
        access: () => undefined,
        promptText: catalogueTexts('de')
      },
      {
        agentId: 'assistant',
        chat: 'c1',
        effectId: 'think:m1',
        environment: cwd,
        session: { kind: 'new', id: input.session.id },
        message: input.prompt,
        history: []
      },
      { runId: 'r1', now: 0 },
      signal
    )
  ).toEqual({ answer: decision.body, session: input.session.id })
  book.dispose()
  const rows = open().snapshot().records
  expect(rows.map((row) => row.origin.singleTurn).sort()).toEqual(['assistant', 'autopilot', 'inbox', 'thought'])
  for (const row of rows)
    expect(row).toMatchObject({
      source: 'harness',
      lifecycle: 'ended',
      reason: 'exited',
      backend: { provider: account }
    })
  expect(JSON.stringify(rows)).not.toContain(input.prompt)
})

it.each(['failed', 'stopped', 'connection-lost'] as const)('schließt den Lauf auch bei %s', async (reason) => {
  const { book, policy, signal, abort } = setup()
  const provider = policy.turns({
    async *startTurn() {
      yield { kind: 'started' }
      if (reason === 'failed') throw new Error()
      if (reason === 'stopped') abort.abort()
    }
  })
  await collectTurn(provider, input, signal, vi.fn())
  expect(book.snapshot().records).toMatchObject([{ lifecycle: 'ended', reason }])
})

it.each(['permission-required', 'invalid-result'])('überschreibt %s nicht mit Erfolg', async (reason) => {
  const { book, policy, signal } = setup()
  const provider = policy.turns({
    async *startTurn() {
      if (reason === 'permission-required') yield { kind: 'permission-required' }
      yield { kind: 'result', decision: { kind: 'reply', body: reason === 'invalid-result' ? '' : 'Antwort' } }
    }
  })
  expect(await collectTurn(provider, input, signal, vi.fn())).toMatchObject({ reason })
  expect(book.snapshot().records).toMatchObject([{ lifecycle: 'ended', reason: 'failed' }])
})

it('wertet eine nach dem Abbruch eintreffende Antwort nicht als Erfolg', async () => {
  const { book, policy, signal, abort } = setup()
  const provider = policy.turns(
    {
      async *startTurn(request) {
        yield { kind: 'session-bound', sessionId: request.session.id }
        abort.abort()
        yield { kind: 'result', decision }
      }
    },
    account,
    'assistant'
  )
  expect(
    await readOnlyReply(
      { provider: { turns: provider }, lease: (_id, work) => work() },
      cwd,
      'studio',
      input.prompt,
      signal
    )
  ).toEqual({ reason: 'cancelled' })
  expect(book.snapshot().records).toMatchObject([{ lifecycle: 'ended', reason: 'stopped' }])
})

it('ordnet den Autopiloten im Worktree dem Projekt zu und behält die verweigerte Freigabe', async () => {
  const { book, policy } = setup()
  const worktree = absolutePath('/kopie')
  const turns: AgentTurns = {
    async *startTurn(request) {
      yield { kind: 'session-bound', sessionId: request.session.id }
      yield { kind: 'permission-required' }
    }
  }
  const outcome = await ticketTurn(
    { turnsFor: (id, root) => policy.turns(turns, id, 'autopilot', root), reserveTurn: reserve },
    worktree,
    'ticket',
    { folder: '', providerId: account, prompt: input.prompt },
    async () => true,
    cwd
  )
  expect(outcome).toHaveProperty('failure')
  expect(book.snapshot().records).toMatchObject([
    { reason: 'failed', place: { environment: cwd, cwd: worktree, worktree } }
  ])
})

it.each(['fehlend', 'doppelt', 'fremd'])(
  'wertet eine ungültige Bindung des Assistenten als Fehler: %s',
  async (mode) => {
    const { book, policy, signal } = setup()
    const turns = policy.turns(
      {
        async *startTurn(request) {
          if (mode === 'fremd') yield { kind: 'session-bound', sessionId: input.session.id }
          if (mode === 'doppelt') {
            yield { kind: 'session-bound', sessionId: request.session.id }
            yield { kind: 'session-bound', sessionId: request.session.id }
          }
          yield { kind: 'result', decision }
        }
      },
      account,
      'assistant'
    )
    const result = await readOnlyReply(
      { provider: { turns }, lease: (_id, work) => work() },
      cwd,
      'studio',
      input.prompt,
      signal
    )
    expect(result).toEqual({ reason: 'invalid' })
    expect(book.snapshot().records).toMatchObject([{ reason: 'failed' }])
  }
)

it('führt eine Routine auch mit der vom Anbieter vergebenen Session als einen Lauf', async () => {
  const { book, policy, signal } = setup()
  const provider = policy.turns(
    {
      async *startTurn() {
        yield {
          kind: 'session-bound',
          sessionId: parse(turnInputSchema, { ...input, session: { kind: 'new', id: 'remote' } }).session.id
        }
        yield { kind: 'result', decision }
      }
    },
    'codex',
    'routine',
    cwd
  )
  expect(await readRoutineReply(provider, { ...input, ephemeral: true }, signal)).toBe(decision.body)
  expect(book.snapshot().records).toMatchObject([
    {
      id: input.session.id,
      origin: { agent: input.agentId, singleTurn: 'routine' },
      lifecycle: 'ended',
      reason: 'exited',
      backend: { provider: 'codex' }
    }
  ])
})

it('startet die Routine erst nach gespeichertem Start und lässt einen neuen Versuch zu', async () => {
  const { file, book, open, turns, policy, signal } = setup()
  const run = vi.spyOn(turns, 'startTurn')
  const provider = policy.turns(turns, account, 'routine', cwd)
  const request = { ...input, ephemeral: true } as const
  vi.spyOn(file, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
  await readRoutineReply(provider, request, signal)
  expect(run).not.toHaveBeenCalled()
  expect(book.read.get(input.session.id)).toBeUndefined()
  expect(await readRoutineReply(provider, request, signal)).toBe(decision.body)
  expect(run).toHaveBeenCalledOnce()
  book.dispose()
  expect(open().read.get(input.session.id)).toMatchObject({
    origin: { singleTurn: 'routine', agent: input.agentId },
    lifecycle: 'ended'
  })
})
