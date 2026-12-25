import { describe, expect, it, vi } from 'vitest'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import type { AgentProfile } from '@src/shared/agent-profiles/model'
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
  // Nach der Frage entstanden: In „Braucht dich“ steht der länger wartende Eintrag oben (agent-inbox/57).
  const updatedAt = Date.parse(source.createdAt) + 1
  return { id: 'delivery', threadId, messageId: requestId, recipient: 'reviewer', status, attempt, updatedAt }
}
const root = absolutePath('C:/projekt')

describe('Offene Inbox-Fragen', () => {
  it.each(['failed', 'uncertain'] as const)('zählt %s bei Postfachübernahmen ohne CLI-Versuch', (status) => {
    const claims = [{ ...delivery(status, 0), coordinated: true }]
    expect(inboxAttention(snapshot(source), { deliveries: claims }).map((item) => item.kind)).toEqual([
      'decision_request',
      status
    ])
  })
  it('zählt ein bestätigtes Ende nicht noch einmal', () => {
    const claims = [{ ...delivery('failed', 0), coordinated: true, reason: 'resolved' as const }]
    expect(inboxAttention(snapshot(source), { deliveries: claims })).toHaveLength(1)
  })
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

describe('Handlungsbedarf nach der Versionsumstellung', () => {
  it('belässt die Frage bei einer Meinung beim Menschen und trennt Antwort und Rat auch nach Neustart', async () => {
    const other = { ...source, id: '9c4eedad-4d24-42b7-a205-d609c7c24b78' }
    const input = snapshot(source, other)
    const writer = { publishMessage: vi.fn().mockResolvedValue({ ok: true, id: requestId }) }
    const action = { kind: 'advice' as const, recipient: 'agent:reviewer', note: 'Bitte prüfen' }
    await answerInboxQuestion(writer, root, input, { threadId, messageId: requestId, action })
    const advice = writer.publishMessage.mock.calls[0]?.[1]
    expect(advice).toMatchObject({
      kind: 'question',
      questionAction: 'advice',
      replyTo: requestId,
      to: ['agent:reviewer']
    })
    expect(inboxAttention(snapshot(source, other, advice))).toHaveLength(2)
    await answerInboxQuestion(writer, root, input, {
      threadId,
      messageId: requestId,
      action: { kind: 'answer', option: 0, note: '' }
    })
    const answer = writer.publishMessage.mock.calls[1]?.[1]
    expect(answer.id).not.toBe(advice.id)
    const restored = snapshot(source, other, advice, answer)
    expect(inboxAttention(restored).map((item) => item.messageId)).toEqual([other.id])
  })
  it('erlaubt eigene Antworten für normale Fragen, aber keine stellvertretende Freigabe', async () => {
    const writer = { publishMessage: vi.fn().mockResolvedValue({ ok: true, id: requestId }) }
    const normal = { ...source, kind: 'question' as const }
    const command = { threadId, messageId: requestId, action: { kind: 'answer' as const, note: 'Eigene Antwort' } }
    expect(await answerInboxQuestion(writer, root, snapshot(normal), command)).toHaveProperty('ok')
    const approval = { ...normal, replyTo: 'approval' }
    const deliveries = [
      {
        ...delivery('awaiting_approval', 1),
        recipient: 'author',
        messageId: 'approval',
        reason: 'permission-required' as const
      }
    ]
    expect(
      await answerInboxQuestion(
        writer,
        root,
        snapshot(approval),
        { ...command, action: { kind: 'forward', recipient: 'agent:reviewer', note: '' } },
        undefined,
        { deliveries }
      )
    ).toEqual({ reason: 'invalid-fields' })
    expect(writer.publishMessage).toHaveBeenCalledOnce()
  })
  it('bindet V2-Antworten an die Frage und veröffentlicht nur über den Koordinator', async () => {
    const data = snapshot(source)
    data.threads[0]!.schemaVersion = 2
    const writer = { publishMessage: vi.fn() }
    const publish = vi.fn().mockResolvedValue({ ok: true, messageId: 'a' })
    const coordinator = { resolve: vi.fn().mockResolvedValue({ value: { root, id: 'stamm' } }), publish }
    const options = { coordinator, context: root, live: () => true, deliveries: [] }
    for (const option of [0, 1])
      await answerInboxQuestion(
        writer,
        root,
        data,
        { threadId, messageId: source.id, action: { kind: 'answer', option, note: '' } },
        undefined,
        options
      )
    expect(writer.publishMessage).not.toHaveBeenCalled()
    const first = publish.mock.calls[0]?.[1]
    expect(first).toMatchObject({
      actor: 'human:owner',
      replyTo: requestId,
      questionAction: 'answer',
      kind: 'decision'
    })
    expect(first.idempotencyKey).toBe(publish.mock.calls[1]?.[1].idempotencyKey)
  })
  it('zählt nur Freigaben ohne eigene Rückfrage sowie eingreifpflichtige Grenzen', () => {
    const deliveries = [
      { ...delivery('awaiting_approval', 0), reason: 'file-approval' as const },
      { ...delivery('blocked', 1), id: 'limit', reason: 'activation-limit' as const },
      { ...delivery('blocked', 1), id: 'mail', reason: 'mailbox' as const }
    ]
    expect(inboxAttention(snapshot(source), { deliveries }).map((item) => item.kind)).toEqual([
      'decision_request',
      'approval',
      'limit'
    ])
  })
})
