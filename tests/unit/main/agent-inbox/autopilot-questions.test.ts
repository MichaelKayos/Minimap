import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { answerInboxQuestion } from '@src/main/agent-inbox/question-actions'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import {
  actor,
  attachId,
  fixture,
  question,
  questionId,
  receiptId,
  root,
  sessionId,
  snapshot,
  threadId,
  ticket
} from './autopilot-questions.testutil'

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
    vi.mocked(sessions.stop).mockResolvedValue({ reason: 'failed' })
    state({ state: 'free', attachId })
    const scope = service.follow(root)
    try {
      await vi.advanceTimersByTimeAsync(4500)
      // Die Frage lässt sich weiter beantworten; erst nach einer Minute folgt ein zweiter Versuch.
      expect(read().phase).toBe('holding')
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
      expect(read().phase).toBe('dismissed')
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
