import { describe, expect, it, vi } from 'vitest'
import type { AgentProfile, InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import type { Delivery } from '@src/shared/agent-inbox/delivery'
import { inboxAttention, openQuestions } from '@src/shared/agent-inbox/questions'
import { answerInboxQuestion } from '@src/main/agent-inbox/question-actions'
import { absolutePath } from '@src/shared/brands'

const threadId = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
const requestId = '5c4eedad-4d24-42b7-a205-d609c7c24b78'
const source: InboxMessage = {
  id: requestId,
  threadId,
  createdAt: '2026-12-11T12:15:00Z',
  from: 'agent:author',
  to: ['human:owner'],
  kind: 'decision_request',
  replyTo: null,
  correlationId: requestId,
  expectsResponse: true,
  references: [],
  body: 'Wie soll es weitergehen?',
  fingerprint: 'frage',
  isNew: false,
  question: { reason: 'Es gibt zwei Wege', impact: 'Der Test wartet', options: ['A', 'B'] }
}
const profile = (id: string, activation: AgentProfile['activation'] = 'addressed'): AgentProfile => ({
  id,
  name: id,
  description: '',
  model: 'default',
  effort: 'default',
  activation,
  provider: 'claude-code',
  allowedTargets: ['human:owner'],
  capabilityProfile: 'read-only',
  maxConcurrentRuns: 1,
  body: ''
})
function snapshot(...messages: InboxMessage[]): InboxSnapshot {
  return {
    revision: 1,
    baseline: 1,
    diagnostics: [],
    profiles: [profile('author'), profile('reviewer'), profile('disabled', 'disabled')],
    threads: [
      {
        id: threadId,
        createdAt: source.createdAt,
        createdBy: 'agent:author',
        title: 'Review',
        lifecycle: 'open',
        participants: ['human:owner', 'agent:author', 'agent:reviewer', 'agent:disabled'],
        mode: 'addressed',
        references: [],
        body: '',
        messages
      }
    ]
  }
}
function delivery(status: Delivery['status'], attempt: number): Delivery {
  return { id: 'delivery', threadId, messageId: requestId, recipient: 'reviewer', status, attempt, updatedAt: 12 }
}
const root = absolutePath('C:/projekt')

describe('Offene Inbox-Fragen', () => {
  it('zählt gelesene Fragen weiterhin und nur Zustellungen mit nötiger Entscheidung', () => {
    const current = snapshot(source)
    expect(inboxAttention(current).map(({ kind }) => kind)).toEqual(['decision_request'])
    expect(
      inboxAttention(current, { deliveries: [delivery('queued', 0), delivery('uncertain', 1)] }).map(({ kind }) => kind)
    ).toEqual(['decision_request', 'uncertain'])
    expect(inboxAttention(current, { deliveries: [delivery('failed', 0)] })).toHaveLength(1)
    expect(openQuestions([{ ...source, to: ['human:guest'] }])).toEqual([])
  })

  it('schließt nur durch eine mit der Anfrage verknüpfte Entscheidung oder Aktion', () => {
    const reply = {
      ...source,
      id: '3c4eedad-4d24-42b7-a205-d609c7c24b78',
      replyTo: source.id,
      from: 'human:owner',
      to: ['agent:author'],
      kind: 'decision' as const
    }
    expect(openQuestions([source, { ...reply, correlationId: reply.id }])).toEqual([source])
    expect(openQuestions([source, reply])).toEqual([])
    expect(openQuestions([source, { ...reply, questionAction: 'dismiss', kind: 'status' }])).toEqual([])
  })

  it('bindet die Entscheidung an eine gewählte Option und setzt nur den Absender fort', async () => {
    const writer = { publishMessage: vi.fn().mockResolvedValue({ ok: true, id: requestId }) }
    const input = { threadId, messageId: requestId, action: { kind: 'answer' as const, note: 'Bitte so' } }
    expect(await answerInboxQuestion(writer, root, snapshot(source), input)).toEqual({ reason: 'invalid-fields' })
    expect(writer.publishMessage).not.toHaveBeenCalled()
    await answerInboxQuestion(writer, root, snapshot(source), { ...input, action: { ...input.action, option: 1 } })
    expect(writer.publishMessage).toHaveBeenLastCalledWith(
      root,
      expect.objectContaining({
        kind: 'decision',
        replyTo: requestId,
        correlationId: requestId,
        to: ['agent:author'],
        body: 'B\n\nBitte so',
        expectsResponse: true
      })
    )
  })

  it('gibt nur an aktive Teilnehmer weiter und hält einen privaten Erledigungsgrund ohne Zustellung fest', async () => {
    const writer = { publishMessage: vi.fn().mockResolvedValue({ ok: true, id: requestId }) }
    const forward = {
      threadId,
      messageId: requestId,
      action: { kind: 'forward' as const, recipient: 'agent:disabled', note: '' }
    }
    expect(await answerInboxQuestion(writer, root, snapshot(source), forward)).toEqual({ reason: 'invalid-fields' })
    expect(writer.publishMessage).not.toHaveBeenCalled()
    await answerInboxQuestion(writer, root, snapshot(source), {
      ...forward,
      action: { ...forward.action, recipient: 'agent:reviewer' }
    })
    expect(writer.publishMessage).toHaveBeenLastCalledWith(
      root,
      expect.objectContaining({
        kind: 'question',
        questionAction: 'forward',
        replyTo: requestId,
        to: ['agent:reviewer']
      })
    )
    await answerInboxQuestion(writer, root, snapshot(source), {
      threadId,
      messageId: requestId,
      action: { kind: 'dismiss', reason: 'Schon geklärt', inform: false }
    })
    expect(writer.publishMessage).toHaveBeenLastCalledWith(
      root,
      expect.objectContaining({
        kind: 'status',
        questionAction: 'dismiss',
        replyTo: requestId,
        expectsResponse: false,
        to: ['human:owner'],
        body: 'Schon geklärt'
      })
    )
  })
})
