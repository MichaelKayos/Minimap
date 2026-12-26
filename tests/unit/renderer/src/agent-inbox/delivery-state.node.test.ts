import { describe, expect, it } from 'vitest'
import { pendingForChat } from '@src/renderer/src/agent-inbox/delivery-state'
import { deliveryActions, isOpenDelivery } from '@src/shared/agent-inbox/delivery-actions'
import type { Delivery } from '@src/shared/agent-inbox/delivery'

const delivery = (threadId: string, status: Delivery['status']) => ({ threadId, status }) as Delivery

describe('isOpenDelivery: ob eine Zustellung noch offen ist (infrastructure/27)', () => {
  it('offen ist alles außer abgeschlossen und abgebrochen', () => {
    expect(isOpenDelivery({ status: 'queued' })).toBe(true)
    expect(isOpenDelivery({ status: 'running' })).toBe(true)
    expect(isOpenDelivery({ status: 'failed' })).toBe(true)
    expect(isOpenDelivery({ status: 'completed' })).toBe(false)
    expect(isOpenDelivery({ status: 'canceled' })).toBe(false)
  })
})

describe('pendingForChat: offene Zustellungen eines Chats', () => {
  it('zählt nur Zustellungen dieses Chats, die weder abgeschlossen noch abgebrochen sind', () => {
    const rows = [
      delivery('chat-1', 'queued'),
      delivery('chat-1', 'completed'),
      delivery('chat-1', 'canceled'),
      delivery('chat-2', 'queued')
    ]
    expect(pendingForChat(rows, 'chat-1')).toBe(1)
  })
})

describe('deliveryActions: koordinierte Zustellungen', () => {
  const actions = (status: Delivery['status'], reason?: Delivery['reason']) =>
    deliveryActions({ status, reason, coordinated: true } as Delivery)
  it('lassen sich nur am Limit vor dem Start erneut versuchen', () => {
    expect(actions('blocked', 'rate-limited')).toEqual(['retry'])
    expect(actions('blocked', 'signed-out')).toEqual([])
    expect(actions('failed', 'rate-limited')).toEqual([])
    expect(actions('awaiting_approval', 'manual')).toEqual(['run'])
  })
})
