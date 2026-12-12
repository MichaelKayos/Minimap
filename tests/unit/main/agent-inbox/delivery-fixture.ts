import * as v from 'valibot'
import { vi } from 'vitest'
import type { DeliveryRuntime } from '@src/main/agent-inbox/delivery-turn'
import { inboxSnapshotSchema, type InboxMessage } from '@src/shared/agent-inbox/model'

export const uid = (number: number): string => '00000000-0000-4000-8000-' + String(number).padStart(12, '0')
const threadId = uid(900)
export const names = ['architekt', 'tester', 'pruefer']
const participants = ['human:owner', ...names.map((name) => 'agent:' + name)]

export function message(number: number, patch: Partial<InboxMessage> = {}): InboxMessage {
  return {
    id: uid(number),
    threadId,
    from: 'human:owner',
    kind: 'question',
    createdAt: '2026-12-11T00:00:00Z',
    replyTo: null,
    references: [],
    to: ['agent:architekt'],
    correlationId: uid(number),
    body: 'Bitte nachsehen.',
    fingerprint: uid(number),
    expectsResponse: true,
    isNew: true,
    ...patch
  }
}

export function snapshot(messages: InboxMessage[], opts: { checkout?: string; manual?: string; round?: boolean } = {}) {
  const groups = new Map<string, InboxMessage[]>()
  for (const entry of messages) {
    const group = groups.get(entry.threadId) ?? []
    groups.set(entry.threadId, [...group, entry])
  }
  return v.parse(inboxSnapshotSchema, {
    revision: 1,
    baseline: 1,
    checkout: opts.checkout ?? 'feature/inbox',
    diagnostics: [],
    threads: Array.from(groups, ([id, entries]) => ({
      id,
      title: 'Rückfrage',
      createdAt: message(1).createdAt,
      createdBy: 'human:owner',
      participants,
      mode: opts.round ? 'round' : 'addressed',
      lifecycle: 'open',
      body: '',
      messages: entries
    })),
    profiles: names.map((name) => ({
      id: name,
      name,
      activation: opts.manual === name ? 'manual' : 'addressed',
      body: 'Arbeite an der gestellten Frage.',
      allowedTargets: participants
    }))
  })
}

export const noReply = { kind: 'result', decision: { kind: 'no_reply' } } as const

export function fixtureRuntime(
  startTurn: DeliveryRuntime['provider']['turns'] = {
    async *startTurn() {
      yield noReply
    }
  }
) {
  let next = 1_000
  return {
    now: () => 10_000,
    uuid: () => uid(next++),
    provider: { turns: startTurn, authStatus: vi.fn(async () => 'signed-in' as const) }
  }
}
