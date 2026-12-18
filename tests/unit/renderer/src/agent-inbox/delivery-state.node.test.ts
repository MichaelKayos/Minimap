import { describe, expect, it } from 'vitest'
import { isOpenDelivery, pendingForChat } from '@src/renderer/src/agent-inbox/delivery-state'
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
