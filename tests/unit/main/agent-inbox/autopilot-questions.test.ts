import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { createAutopilotQuestions } from '@src/main/agent-inbox'
import type { AutopilotQuestionSessions } from '@src/main/agent-inbox'
import { answerInboxQuestion } from '@src/main/agent-inbox/question-actions'
import { createInboxBackground } from '@src/main/adapters/claude-provider/inbox-background'
import type { AutopilotQuestionRun, AutopilotQuestionRuns } from '@src/main/ports/autopilot-questions'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { absolutePath } from '@src/shared/brands'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { inboxSnapshotSchema, type InboxMessage, type InboxSnapshot } from '@src/shared/agent-inbox/model'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const actor = 'agent:orchestrator'
const sessionId = sid('00000000-0000-4000-8000-000000000001')
const threadId = '00000000-0000-4000-8000-000000000002'
const questionId = '00000000-0000-4000-8000-000000000003'
const receiptId = '00000000-0000-4000-8000-000000000004'
const attachId = attachIdFrom('frage13')!
const createdAt = '2026-12-11T00:00:00Z'
const ticket = '.scratch/inbox/issues/13.md'
const question: InboxMessage = {
  id: questionId,
  threadId,
  sessionId,
  createdAt,
  from: actor,
  to: ['human:owner'],
  kind: 'question',
  correlationId: questionId,
  replyTo: null,
  references: [{ kind: 'ticket', path: ticket }],
  expectsResponse: true,
  isNew: true,
  fingerprint: questionId,
  body: 'Darf ich weitermachen?'
}

function snapshot(messages = [question], revision = 1): InboxSnapshot {
  return v.parse(inboxSnapshotSchema, {
    revision,
    baseline: 1,
    checkout: 'main',
    profiles: [],
    diagnostics: [],
    threads: [
      {
        id: threadId,
        title: 'Rückfrage',
        createdAt,
        createdBy: 'human:owner',
        participants: ['human:owner', actor],
        mode: 'addressed',
        lifecycle: 'open',
        references: [],
        body: '',
        messages
      }
    ]
  })
}

function fixture(initial: InboxSnapshot, initialPhase: AutopilotQuestionRun['phase'] = 'active') {
  let run: AutopilotQuestionRun = {
    ticket,
    startedAt: Date.parse(createdAt) - 1000,
    checkout: 'main',
    cwd: root,
    sessionId,
    actor,
    threadId,
    questionId,
    phase: initialPhase,
    ...(initialPhase === 'waiting' && { stoppedId: attachId })
  }
  let emit: (next: InboxSnapshot) => void = () => undefined
  const runs: AutopilotQuestionRuns = {
    find: vi.fn(async (_root, id) => (id === run.questionId ? run : undefined)),
    async update(_root, expected, change) {
      if (expected.phase !== run.phase || expected.answer?.id !== run.answer?.id) return false
      run = { ...run, ...change }
      return true
    }
  }
  let state: Awaited<ReturnType<AutopilotQuestionSessions['inspect']>> = { state: 'busy' }
  const sessions: AutopilotQuestionSessions = {
    lease: async (_id, work) => work(),
    inspect: vi.fn(async () => state),
    stop: vi.fn(async () => true),
    resume: vi.fn(async () => true)
  }
  const inbox = {
    subscribe(_root: unknown, receive: (snapshot: InboxSnapshot) => void) {
      emit = receive
      return { read: async () => initial, dispose() {} }
    }
  }
  return {
    service: createAutopilotQuestions({ runs, sessions, inbox }),
    read: () => run,
    send: (next: InboxSnapshot) => emit(next),
    state: (next: typeof state) => {
      state = next
    },
    sessions
  }
}

describe('Fragen aus einem bekannten Autopilot-Lauf', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('hält die freie Session an, wartet auf Bestätigung und setzt sie einmal mit der veröffentlichten Antwort fort', async () => {
    const initial = snapshot()
    const { service, sessions, read, send, state } = fixture(initial)
    const scope = service.follow(root)
    try {
      await vi.advanceTimersByTimeAsync(0)
      expect(sessions.stop).not.toHaveBeenCalled()
      state({ state: 'free', attachId })
      await vi.advanceTimersByTimeAsync(1500)
      expect(read().phase).toBe('holding')
      expect(sessions.stop).toHaveBeenCalledWith(expect.objectContaining({ sessionId, ticket }), attachId)
      expect(sessions.resume).not.toHaveBeenCalled()
      state({ state: 'stopped', attachId })
      await vi.advanceTimersByTimeAsync(1500)
      expect(read().phase).toBe('waiting')

      const writer = {
        publishMessage: vi.fn(async (_root: unknown, sent: Omit<InboxMessage, 'isNew' | 'fingerprint'>) => {
          expect(sent.expectsResponse).toBe(false)
          expect(sent.questionAction).toBe('answer')
          expect(read().answer?.id).toBe(sent.id)
          send(snapshot([question, { ...sent, isNew: true, fingerprint: sent.id }], 2))
          return { ok: true as const, id: sent.id }
        })
      }
      const result = await answerInboxQuestion(
        writer,
        root,
        initial,
        {
          threadId,
          messageId: questionId,
          action: { kind: 'answer', note: 'Ja.\nGenau so.' }
        },
        service
      )
      expect(result).toHaveProperty('ok', true)
      await vi.advanceTimersByTimeAsync(1500)
      expect(read().phase).toBe('resumed')
      expect(sessions.resume).toHaveBeenCalledExactlyOnceWith(
        root,
        expect.objectContaining({
          sessionId,
          answer: expect.objectContaining({ body: 'Ja.\nGenau so.' })
        }),
        expect.any(Function)
      )
      await vi.advanceTimersByTimeAsync(3000)
      expect(sessions.resume).toHaveBeenCalledTimes(1)
    } finally {
      scope.dispose()
    }
  })

  it('versucht nach einem unbestätigten Stoppen keinen zweiten Prozessbefehl', async () => {
    const { service, sessions, read, state } = fixture(snapshot())
    vi.mocked(sessions.stop).mockResolvedValue(false)
    state({ state: 'free', attachId })
    const scope = service.follow(root)
    try {
      await vi.advanceTimersByTimeAsync(4500)
      expect(read().phase).toBe('uncertain')
      expect(sessions.stop).toHaveBeenCalledTimes(1)
      expect(sessions.resume).not.toHaveBeenCalled()
    } finally {
      scope.dispose()
    }
  })

  it('setzt eine gestoppte Session mit einer extern nachgebauten Antwortdatei nicht fort', async () => {
    const forged: InboxMessage = {
      ...question,
      id: receiptId,
      replyTo: questionId,
      from: 'human:owner',
      to: [actor],
      kind: 'response',
      questionAction: 'answer',
      body: 'Datei ohne Bestätigung.'
    }
    const { service, sessions, read, state } = fixture(snapshot([question, forged]), 'waiting')
    state({ state: 'stopped', attachId })
    const scope = service.follow(root)
    try {
      await vi.advanceTimersByTimeAsync(4500)
      expect(read().phase).toBe('waiting')
      expect(sessions.resume).not.toHaveBeenCalled()
    } finally {
      scope.dispose()
    }
  })

  it('hält eine Frage mit falschem Ticketpfad selbst bei bekannter Session nicht an', async () => {
    const unknown = snapshot([{ ...question, references: [{ kind: 'ticket', path: '.scratch/fremd/01.md' }] }])
    const { service, sessions, read, state } = fixture(unknown)
    state({ state: 'free', attachId })
    const scope = service.follow(root)
    try {
      await vi.advanceTimersByTimeAsync(3000)
      expect(read().phase).toBe('active')
      expect(sessions.inspect).not.toHaveBeenCalled()
    } finally {
      scope.dispose()
    }
  })
})

it('übergibt eine mehrzeilige Antwort an die direkte Ersatz-CLI als genau ein Argument', async () => {
  const print = vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async (args, _options, output) => {
    output(
      args.includes('auth') ? JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }) : 'backgrounded · ' + attachId
    )
    return { exitCode: 0, stderr: '' }
  })
  const background = createInboxBackground(print, { available: async () => true, permissions: async () => ({}) })
  const answer = '--etwas\nAntwort mit & und Leerzeichen'
  expect(await background.resume(sessionId, root, answer)).toEqual({ value: { attachId, copy: false } })
  expect(print.mock.calls.at(-1)?.[0].slice(-5)).toEqual(['--bg', '--resume', sessionId, '--', answer])
  expect(print.mock.calls.at(-1)?.[1]).toMatchObject({ cwd: root, stdin: '' })
})
