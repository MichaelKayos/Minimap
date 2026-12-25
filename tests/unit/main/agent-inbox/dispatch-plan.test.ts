import { describe, expect, it } from 'vitest'
import { blockerOf, project, type Candidate } from '@src/main/agent-inbox/dispatch-plan'
import type { InboxClaimRow } from '@src/main/agent-inbox'

const claim = (deliveryId: string, state: InboxClaimRow['state'], recipient = 'agent:reviewer') =>
  ({
    deliveryId,
    state,
    recipient,
    threadId: 'chat',
    messageId: 'nachricht-' + deliveryId,
    revision: 1
  }) as InboxClaimRow

function candidate(provider: 'mailbox' | 'claude-code', blocker: InboxClaimRow) {
  const message = { id: 'm', from: 'human:owner', fingerprint: 'f', correlationId: 'm' }
  return {
    claim: claim('neu', 'queued'),
    blocker,
    message,
    profile: { id: 'reviewer', provider },
    publication: { origin: 'verified' },
    thread: { id: 'chat', messages: [message] },
    manual: false
  } as unknown as Candidate
}
const context = {
  inboxId: 'inbox',
  checkout: '',
  verifiedCheckout: null,
  profileHash: 'p',
  now: 1,
  uuid: () => 'antwort',
  trust: 'verified'
} as const

describe('Seit wann ein Auftrag wartet', () => {
  const blocker = claim('lauf', 'uncertain')
  const before = project(candidate('mailbox', blocker), context)!
  const later = { ...context, now: 900, verifiedCheckout: 'neuer-commit' }
  it('bleibt nach einem Commit im Hauptordner gleich, solange Zustand und Grund gleich sind', () => {
    const after = project(candidate('mailbox', blocker), later, before)
    expect(after).toMatchObject({ reason: 'recipient-busy', updatedAt: 1, managed: { checkout: 'neuer-commit' } })
  })
  it('beginnt mit einem anderen Grund neu', () => {
    const after = project(candidate('mailbox', claim('lauf', 'running')), later, before)
    expect(after).toMatchObject({ reason: 'mailbox', updatedAt: 900 })
  })
})

describe('Belegter Empfänger', () => {
  it('übergeht den eigenen laufenden Turn, den Auftrag selbst und andere Empfänger', () => {
    const waiting = claim('neu', 'queued')
    const running = claim('lauf', 'running')
    const own = new Map([['lauf', { status: 'running' as const }]])
    expect(blockerOf(waiting, [running], own)).toBeUndefined()
    expect(blockerOf(waiting, [waiting, claim('fremd', 'running', 'agent:autor')], new Map())).toBeUndefined()
    expect(blockerOf(waiting, [running], new Map())).toBe(running)
  })
  it.each([
    ['mailbox', 'running', 'mailbox'],
    ['mailbox', 'uncertain', 'recipient-busy'],
    ['claude-code', 'running', 'recipient-busy']
  ] as const)('zeigt für %s mit Auftrag im Stand %s den Grund %s', (provider, state, reason) => {
    expect(project(candidate(provider, claim('lauf', state)), context)).toMatchObject({ status: 'blocked', reason })
  })
})
