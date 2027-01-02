import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultDeliverySettings, type Delivery, type DeliverySnapshot } from '@src/shared/agent-inbox/delivery'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import InboxAttentionLinks from '@src/renderer/src/components/agent-inbox/InboxAttentionLinks.vue'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxAttentionStore } from '@src/renderer/src/stores/inbox-attention'
import InboxLiveDelivery from '@src/renderer/src/components/agent-inbox/InboxLiveDelivery.vue'
import InboxMessageDeliveries from '@src/renderer/src/components/agent-inbox/InboxMessageDeliveries.vue'
import { useInboxChatOpenStore } from '@src/renderer/src/stores/inbox-chat-open'
import { useInboxDeferrals } from '@src/renderer/src/stores/inbox-deferrals'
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
  const cases: [Delivery['status'], Delivery['reason'], boolean, string[]][] = [
    ['running', undefined, true, ['Stoppen']],
    ['running', 'claimed', true, []],
    ['awaiting_approval', 'manual', true, ['Ausführen']],
    ['failed', 'failed', true, ['Klären']],
    ['uncertain', 'unclear', true, ['Klären']],
    ['queued', undefined, false, ['Abbrechen']],
    ['awaiting_approval', 'permission-contact-unavailable', false, ['Abbrechen']],
    ['awaiting_approval', 'manual', false, ['Ausführen', 'Abbrechen']],
    ['blocked', 'provider-unavailable', false, ['Erneut ausführen', 'Abbrechen']],
    ['blocked', 'signed-out', false, ['Erneut ausführen', 'Abbrechen']],
    ['blocked', 'signed-out', true, ['Klären']],
    ['blocked', 'cycle', false, ['Abbrechen']],
    ['uncertain', 'unclear', false, ['Erneut ausführen', 'Abbrechen']],
    ['completed', undefined, false, []],
    ['canceled', undefined, false, []]
  ]
  it.each(cases)(
    'zeigt nur zulässige Aktionen für %s (%s, koordiniert: %s)',
    async (status, reason, coordinated, expected) => {
      const { wrapper, pinia } = mountWithApp(InboxMessageDeliveries, { props: { message } })
      mounted = wrapper
      useInboxDelivery(pinia).snapshot = { ...snapshot, deliveries: [{ ...row, status, reason, coordinated }] }
      await flushPromises()
      await wrapper.get('.delivery-button').trigger('click')
      expect(wrapper.findAll('tbody button').map((b) => b.text())).toEqual(expected)
    }
  )
  it('bietet für eine liegen gebliebene Nachricht „Starten“ an, bis es einen Auftrag gibt (remote-control/504)', async () => {
    const controlDelivery = vi.fn().mockResolvedValueOnce({ reason: 'unavailable' }).mockResolvedValue({ ok: true })
    const old = { ...message, isNew: false }
    const { wrapper, pinia } = mountWithApp(InboxMessageDeliveries, {
      props: { message: old },
      api: { inbox: { controlDelivery } }
    })
    mounted = wrapper
    const store = useInboxDelivery(pinia)
    const unheard = [{ messageId, recipients: ['reviewer'] }]
    store.snapshot = { ...snapshot, deliveries: [], unheard }
    const profile = { id: 'reviewer', name: 'Prüfer', provider: 'claude' }
    const inbox = { checkout: 'main', threads: [{ ...thread, messages: [old] }], profiles: [profile] }
    useInboxStore(pinia).snapshot = { ...useInboxStore(pinia).snapshot, ...inbox } as never
    await flushPromises()
    expect(wrapper.text()).toContain('wartet auf Start')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toBe('Aktion fehlgeschlagen')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(controlDelivery).toHaveBeenLastCalledWith({ id: messageId, action: 'run' })
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    store.snapshot = { ...snapshot, deliveries: [], unheard, settings: { ...defaultDeliverySettings, paused: true } }
    await flushPromises()
    expect(wrapper.find('button').exists()).toBe(false)
    store.snapshot = { ...snapshot, deliveries: [{ ...row, status: 'running' }] }
    await flushPromises()
    expect(wrapper.text()).not.toContain('wartet auf Start')
  })
  it('öffnet aus der Zustellung die Entscheidung und meldet einen fehlenden Auftrag', async () => {
    const job = {
      deliveryId: row.id,
      threadId,
      messageId,
      recipient: 'agent:reviewer',
      fingerprint: 'a'.repeat(64),
      revision: 4,
      state: 'failed'
    }
    const list = vi
      .fn()
      .mockResolvedValueOnce({ value: [] })
      .mockResolvedValue({ value: [job] })
    const { wrapper, pinia } = mountWithApp(InboxMessageDeliveries, {
      props: { message },
      api: { inboxJobs: { list } }
    })
    mounted = wrapper
    useInboxDelivery(pinia).snapshot = { ...snapshot, deliveries: [{ ...row, coordinated: true }] }
    await flushPromises()
    await wrapper.get('.delivery-button').trigger('click')
    const decide = () => wrapper.findAll('tbody button').find((button) => button.text() === 'Klären')!
    await decide().trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toBe('Auftrag nicht verfügbar')
    await decide().trigger('click')
    await flushPromises()
    expect(wrapper.get('.job-dialog').text()).toContain('Erneut beauftragen')
  })
  it('nennt einen hängenden Auftrag beim Wort mit Grund und bietet eine lösende Aktion (agent-inbox/53)', async () => {
    const { wrapper, pinia } = mountWithApp(InboxMessageDeliveries, { props: { message } })
    mounted = wrapper
    const store = useInboxDelivery(pinia)
    const stuck = { ...row, status: 'blocked', reason: 'mailbox', stuck: true, coordinated: true } as const
    store.snapshot = { ...snapshot, deliveries: [stuck] }
    await flushPromises()
    expect(wrapper.get('.delivery-button').text()).toMatch(/hängt.*Nur Postfach/s)
    await wrapper.get('.delivery-button').trigger('click')
    expect(wrapper.findAll('tbody button').map((button) => button.text())).toEqual(['Klären'])
    store.snapshot = { ...snapshot, deliveries: [{ ...stuck, reason: 'cycle', coordinated: false }] }
    await flushPromises()
    expect(wrapper.findAll('tbody button').map((button) => button.text())).toEqual(['Abbrechen'])
  })
  it('vertagt eine gescheiterte Zustellung für sich und holt sie zurück (agent-inbox/57)', async () => {
    const defer = vi.fn().mockResolvedValue(true)
    const deferrals = vi.fn().mockResolvedValue({ revision: 0, entries: {} })
    const { wrapper, pinia, api } = mountWithApp(InboxMessageDeliveries, {
      props: { message },
      api: { inbox: { defer, deferrals } }
    })
    mounted = wrapper
    useInboxDeferrals(pinia).follow()
    useInboxStore(pinia).snapshot = { ...useInboxStore(pinia).snapshot, threads: [thread] }
    const store = useInboxDelivery(pinia)
    store.snapshot = { ...snapshot, deliveries: [{ ...row, status: 'completed' }] }
    await flushPromises()
    expect(wrapper.find('.defer').exists()).toBe(false)
    store.snapshot = snapshot
    await flushPromises()
    await wrapper.get('.defer').trigger('click')
    await wrapper.get('[data-delay=half]').trigger('click')
    await flushPromises()
    const target = { threadId, messageId, deliveryId: row.id }
    expect(defer).toHaveBeenCalledWith({ ...target, until: expect.any(Number) })
    api.emit('inbox.deferralsChanged', { revision: 1, entries: { [row.id]: Date.now() + 60000 } })
    await flushPromises()
    expect(useInboxAttentionStore(pinia).items).toEqual([])
    await wrapper.get('.waiting button').trigger('click')
    expect(defer).toHaveBeenLastCalledWith({ ...target, until: null })
  })
  it('führt vom wartenden zum belegenden Auftrag', async () => {
    const { wrapper, pinia } = mountWithApp(InboxMessageDeliveries, { props: { message } })
    mounted = wrapper
    const open = vi.spyOn(useInboxChatOpenStore(pinia), 'openChat').mockResolvedValue(true)
    const blockedBy = { threadId, messageId: recipientId }
    useInboxDelivery(pinia).snapshot = {
      ...snapshot,
      deliveries: [{ ...row, status: 'blocked', reason: 'recipient-busy', coordinated: true, blockedBy }]
    }
    await flushPromises()
    await wrapper.get('.delivery-button').trigger('click')
    await wrapper.get('tbody button').trigger('click')
    expect(open).toHaveBeenCalledWith(threadId, recipientId)
    expect(wrapper.find('dialog').exists()).toBe(false)
  })
  it('unterscheidet Fragen, Freigaben, Grenzen und Fehler und öffnet die konkrete Zustellung', async () => {
    const { wrapper, pinia } = mountWithApp(InboxAttentionLinks)
    mounted = wrapper
    useInboxStore(pinia).snapshot = {
      baseline: 1,
      revision: 1,
      diagnostics: [],
      profiles: [],
      threads: [
        { ...thread, messages: [{ ...message, kind: 'question', to: ['human:owner'], from: 'agent:reviewer' }] }
      ]
    }
    const attention = useInboxAttentionStore(pinia)
    const visit = vi.spyOn(attention, 'visit').mockResolvedValue(undefined)
    useInboxDelivery(pinia).snapshot = {
      ...snapshot,
      deliveries: [
        { ...row, id: 'confirm', status: 'awaiting_approval', reason: 'permission-contact-unavailable' },
        { ...row, id: 'manual', status: 'awaiting_approval', reason: 'manual' },
        { ...row, id: 'blocked', status: 'blocked', reason: 'activation-limit' },
        { ...row, id: 'failed' },
        { ...row, id: 'overdue', status: 'awaiting_approval', reason: 'manual', stuck: true },
        { ...row, id: 'waiting', status: 'blocked', reason: 'mailbox' },
        { ...row, id: 'stuck', status: 'blocked', reason: 'mailbox', stuck: true },
        { ...row, id: 'uncertain', status: 'uncertain', reason: 'unclear' }
      ]
    }
    await flushPromises()
    expect(wrapper.findAll('.status-word').map((item) => item.text())).toEqual([
      'braucht dich',
      'Freigabe nötig',
      'wartet auf Freigabe',
      'angehalten',
      'gescheitert',
      'hängt · Agent startet manuell',
      'hängt · Nur Postfach',
      'unklar'
    ])
    await wrapper.findAll('button').at(-1)!.trigger('click')
    expect(visit).toHaveBeenCalledWith(expect.objectContaining({ id: 'delivery:uncertain', threadId, messageId }))
  })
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
    expect(wrapper.get('tbody tr').text()).toContain('Limit erreicht')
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

  it('zeigt nur den Ausführungszustand und die erreichte Grenze ohne Teilantwort', async () => {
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
    expect(wrapper.get('.live-answer').text()).not.toContain('Erster Teil')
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
})
