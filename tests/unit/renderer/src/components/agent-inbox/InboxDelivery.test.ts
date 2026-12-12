import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultDeliverySettings, type Delivery, type DeliverySnapshot } from '@src/shared/agent-inbox/delivery'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import InboxDeliverySettings from '@src/renderer/src/components/agent-inbox/InboxDeliverySettings.vue'
import InboxLiveDelivery from '@src/renderer/src/components/agent-inbox/InboxLiveDelivery.vue'
import InboxMessageDeliveries from '@src/renderer/src/components/agent-inbox/InboxMessageDeliveries.vue'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { mountWithApp } from '@tests/unit/mount'

const threadId = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
const messageId = 'f5163bae-6909-43bd-bcd1-b8d667981722'
const recipientId = '76419070-e997-42a8-88e2-f06c5ff374c4'
const at = Date.parse('2026-12-11T08:13:00Z')
const message: InboxMessage = {
  id: messageId,
  threadId,
  from: 'human:owner',
  to: ['agent:reviewer'],
  kind: 'message',
  createdAt: new Date(at).toISOString(),
  correlationId: messageId,
  body: 'Bitte prüfen',
  expectsResponse: true,
  references: [],
  replyTo: null,
  fingerprint: 'digest',
  isNew: true
}
const thread: InboxSnapshot['threads'][number] = {
  id: threadId,
  title: 'Probe',
  createdAt: message.createdAt,
  createdBy: 'human:owner',
  participants: ['human:owner', 'agent:reviewer'],
  mode: 'addressed',
  lifecycle: 'open',
  references: [],
  body: '',
  messages: [message]
}
const row: Delivery = {
  id: recipientId,
  threadId,
  messageId,
  recipient: 'reviewer',
  status: 'failed',
  reason: 'rate-limited',
  attempt: 1,
  updatedAt: at
}
const snapshot: DeliverySnapshot = {
  revision: 1,
  deliveries: [row],
  settings: defaultDeliverySettings,
  pausedThreads: [],
  authStatus: 'signed-in',
  journalAvailable: true
}
let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe('Zustellungen in der Inbox', () => {
  it('zeigt Fehler und wiederholt nur die gewählte Zustellung', async () => {
    const { wrapper, pinia, api } = mountWithApp(InboxMessageDeliveries, {
      props: { message },
      api: { inbox: { controlDelivery: vi.fn().mockResolvedValue({ ok: true }) } }
    })
    mounted = wrapper
    const store = useInboxDelivery(pinia)
    store.snapshot = snapshot
    await flushPromises()
    expect(wrapper.get('.delivery-button').text()).toContain('gescheitert')
    await wrapper.get('.delivery-button').trigger('click')
    expect(wrapper.get('tbody tr').text()).toContain('Rate limit')
    const retry = wrapper.findAll('tbody button').find((button) => button.text() === 'Erneut ausführen')!
    await retry.trigger('click')
    expect(api.inbox.controlDelivery).toHaveBeenLastCalledWith({ id: recipientId, action: 'retry' })
    store.snapshot = { ...snapshot, deliveries: [{ ...row, status: 'running', reason: undefined }] }
    await flushPromises()
    await wrapper.get('tbody button').trigger('click')
    await flushPromises()
    expect(api.inbox.controlDelivery).toHaveBeenLastCalledWith({ id: recipientId, action: 'stop' })
    expect(wrapper.get('tbody button').attributes('disabled')).toBeDefined()
    expect(wrapper.get('tbody button').text()).toBe('Stoppt …')
  })

  it('hält die laufende Antwort beim Wachsen an derselben Stelle und zeigt die erreichte Grenze', async () => {
    const { wrapper, pinia } = mountWithApp(InboxLiveDelivery, { props: { thread } })
    mounted = wrapper
    const store = useInboxDelivery(pinia)
    const update = (text: string) => {
      store.snapshot = { ...snapshot, deliveries: [{ ...row, status: 'running', text }] }
    }
    update('Erster Teil')
    await flushPromises()
    const article = wrapper.get('.live-answer').element
    expect(wrapper.get('.live-answer').text()).toContain('in Arbeit')
    update('Erster Teil und zweiter Teil')
    await flushPromises()
    expect(wrapper.get('.live-answer').element).toBe(article)
    expect(wrapper.get('.live-answer').text()).toContain('Erster Teil und zweiter Teil')
    store.snapshot = {
      ...snapshot,
      deliveries: [{ ...row, status: 'blocked', reason: 'activation-limit' }],
      chains: [{ correlationId: messageId, activations: 8, minutes: 2, delegations: 1 }]
    }
    await flushPromises()
    expect(wrapper.get('.chain-stop').text()).toContain('angehalten')
    expect(wrapper.get('.chain-stop').text()).toContain('8 von 8')
  })

  it('zeigt die erreichte Zeitgrenze auch bei unklarem Ausgang ohne wartende Zustellung', async () => {
    const { wrapper, pinia } = mountWithApp(InboxLiveDelivery, { props: { thread } })
    mounted = wrapper
    useInboxDelivery(pinia).snapshot = {
      ...snapshot,
      deliveries: [{ ...row, status: 'uncertain', reason: 'chain-timeout' }]
    }
    await flushPromises()
    expect(wrapper.get('.chain-stop').text()).toContain('angehalten')
  })

  it('prüft den Provider beim Öffnen und speichert Pause und Grenzen erst mit Übernehmen', async () => {
    const { wrapper, api } = mountWithApp(InboxDeliverySettings, {
      api: {
        inbox: {
          deliveryProvider: vi.fn().mockResolvedValue({ authStatus: 'signed-out', version: '2.1.345' }),
          configureDelivery: vi.fn().mockResolvedValue({ ok: true })
        }
      }
    })
    mounted = wrapper
    await flushPromises()
    expect(api.inbox.deliveryProvider).toHaveBeenCalledTimes(1)
    expect(wrapper.get('.provider').text()).toContain('nicht angemeldet')
    await wrapper.get('input[type="checkbox"]').setValue(true)
    await wrapper.findAll('input[type="number"]')[0]!.setValue(3)
    expect(api.inbox.configureDelivery).not.toHaveBeenCalled()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.inbox.configureDelivery).toHaveBeenCalledWith({
      settings: { ...defaultDeliverySettings, concurrent: 3, paused: true }
    })
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
