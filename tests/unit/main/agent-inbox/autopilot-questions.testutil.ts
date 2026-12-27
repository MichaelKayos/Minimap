/** Ein bekannter Autopilot-Lauf mit Rückfrage für die Tests des Koordinators (agent-inbox/13). */
import { vi } from 'vitest'
import * as v from 'valibot'
import { createAutopilotQuestions, type AutopilotQuestionSessions } from '@src/main/agent-inbox'
import type { AutopilotQuestionRun, AutopilotQuestionRuns } from '@src/main/ports/autopilot-questions'
import { absolutePath } from '@src/shared/brands'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { inboxSnapshotSchema, type InboxMessage, type InboxSnapshot } from '@src/shared/agent-inbox/model'
import { sid } from '@tests/fakes/session-id'

export const root = absolutePath('/repo')
export const actor = 'agent:orchestrator'
export const sessionId = sid('00000000-0000-4000-8000-000000000001')
export const threadId = '00000000-0000-4000-8000-000000000002'
export const questionId = '00000000-0000-4000-8000-000000000003'
export const receiptId = '00000000-0000-4000-8000-000000000004'
export const attachId = attachIdFrom('frage13')!
export const createdAt = '2026-12-11T00:00:00Z'
export const ticket = '.scratch/inbox/issues/13.md'
export const question: InboxMessage = {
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

export function snapshot(messages = [question], revision = 1, thread: object = {}): InboxSnapshot {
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
        messages,
        ...thread
      }
    ]
  })
}

/** Ein bekannter Lauf mit seiner Frage; `given` ändert ihn, etwa `checkout: null` wie der angemeldete. */
export function fixture(
  initial: InboxSnapshot,
  initialPhase: AutopilotQuestionRun['phase'] = 'active',
  given: Partial<AutopilotQuestionRun> = {}
) {
  let run: AutopilotQuestionRun = {
    ticket,
    startedAt: Date.parse(createdAt) - 1000,
    checkout: 'main',
    cwd: root,
    sessionId,
    actor,
    threadId,
    questionId,
    line: 1,
    phase: initialPhase,
    ...(initialPhase === 'waiting' && { stoppedId: attachId }),
    ...given
  }
  let emit: (next: InboxSnapshot) => void = () => undefined
  const runs: AutopilotQuestionRuns = {
    list: async () => [run],
    register: async () => 'known',
    find: vi.fn(async (_root, id) => (id === run.questionId ? run : undefined)),
    async update(_root, expected, change) {
      if (expected.phase !== run.phase || expected.answer?.id !== run.answer?.id) return false
      run = { ...run, ...change }
      return true
    }
  }
  let state: Awaited<ReturnType<AutopilotQuestionSessions['inspect']>> = { state: 'busy' }
  const sessions: AutopilotQuestionSessions = {
    lease: vi.fn(async (_id, work) => work()) as AutopilotQuestionSessions['lease'],
    takeOver: vi.fn(async (_id, work) => work()),
    isTyping: vi.fn(() => false),
    inspect: vi.fn(async () => state),
    resumable: vi.fn<AutopilotQuestionSessions['resumable']>(async () => ({ value: true })),
    stop: vi.fn<AutopilotQuestionSessions['stop']>(async () => ({ value: true })),
    resume: vi.fn<AutopilotQuestionSessions['resume']>(async () => ({ value: true }))
  }
  let latest = initial
  const ended = vi.fn(() => false)
  const inbox = {
    subscribe(_root: unknown, receive: (snapshot: InboxSnapshot) => void) {
      emit = receive
      return { read: async () => latest, dispose() {} }
    }
  }
  const service = createAutopilotQuestions({ runs, sessions, inbox, ended })
  return {
    service,
    runs,
    /** Ein neuer Prozess mit demselben Speicher. */
    restarted: () => createAutopilotQuestions({ runs, sessions, inbox, ended }),
    read: () => run,
    send: (next: InboxSnapshot) => {
      latest = next
      emit(next)
    },
    /** Hat der Lauf des Autopiloten sein Ende? */
    ended,
    state: (next: typeof state) => {
      state = next
    },
    sessions
  }
}
