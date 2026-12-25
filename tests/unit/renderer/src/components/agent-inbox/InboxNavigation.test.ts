import { afterEach, it, expect, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxAgents } from '@src/renderer/src/stores/inbox-agents'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import InboxView from '@src/renderer/src/components/agent-inbox/InboxView.vue'

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
async function show(data: ReturnType<typeof snapshot>) {
  const result = mountWithApp(InboxView, {
    attach: true,
    api: {
      inbox: { list: vi.fn().mockResolvedValue(data) },
      inboxJobs: { list: vi.fn().mockResolvedValue({ value: [] }) }
    }
  })
  mounted = result.wrapper
  useInboxStore(result.pinia).follow()
  await flushPromises()
  return result
}
it('wechselt per Pfeiltasten die Unterhaltung und mit j und k zwischen offenen Fragen', async () => {
  const question = { from: 'agent:tester', to: ['human:owner'] }
  const { wrapper } = await show(
    snapshot([message(1, question), message(2, question), message(3, { threadId: uid(4) })])
  )
  const key = async (key: string) => {
    await wrapper.get('.inbox').trigger('keydown', { key })
    await flushPromises()
  }
  const active = () => wrapper.get('.chat-item[aria-current]').attributes('data-row')
  const clickAll = wrapper.findAll('.filter-options button').find((b) => b.text().startsWith('Alle'))!
  await clickAll.trigger('click')
  const first = active()
  await key('ArrowDown')
  const second = active()
  expect(second).not.toBe(first)
  await key('ArrowDown')
  expect(active()).toBe(second)
  await key('ArrowUp')
  expect(active()).toBe(first)
  await key('j')
  expect(wrapper.get('.filter-options [aria-pressed=true]').text()).toContain('Braucht dich')
  expect(document.activeElement).toBe(wrapper.get('[data-inbox-message="' + uid(1) + '"]').element)
  await key('j')
  expect(document.activeElement).toBe(wrapper.get('[data-inbox-message="' + uid(2) + '"]').element)
  await key('k')
  expect(document.activeElement).toBe(wrapper.get('[data-inbox-message="' + uid(1) + '"]').element)
  await wrapper.get('.inbox').trigger('keydown', { key: 'f', ctrlKey: true })
  await flushPromises()
  expect(document.activeElement).toBe(wrapper.get('.search').element)
})
it('zeigt einen Chat, in dem Minimap denkt, links unter „In Arbeit“ (AGENT-16)', async () => {
  const item = message(1, { to: ['agent:assistant'], kind: 'message', expectsResponse: false })
  const { wrapper, pinia } = await show(snapshot([item]))
  await wrapper
    .findAll('.filter-options button')
    .find((b) => b.text().startsWith('Alle'))!
    .trigger('click')
  const group = () => wrapper.get('.chat-list .group-label').text()
  expect(group()).toBe('Weitere Unterhaltungen')
  useInboxAgents(pinia).agents = [
    {
      id: 'assistant',
      name: 'Minimap',
      status: 'thinking',
      brain: true,
      work: [{ chat: item.threadId, message: item.id, state: 'running' }]
    }
  ]
  await flushPromises()
  expect(group()).toBe('In Arbeit')
})
it.each([1, 2] as const)(
  'springt aus den Aufträgen zur Nachricht und zeigt nur bei V1 die alte Zustellung (V%i)',
  async (version) => {
    const item = message(5, { kind: 'assignment', schemaVersion: version === 2 ? 2 : undefined })
    const { wrapper, pinia } = await show(snapshot([item]))
    const delivery = useInboxDelivery(pinia)
    delivery.snapshot = {
      ...delivery.snapshot,
      deliveries: [
        {
          id: uid(6),
          threadId: item.threadId,
          messageId: item.id,
          status: 'queued',
          recipient: 'architekt',
          attempt: 0,
          updatedAt: 123,
          coordinated: version === 2
        }
      ]
    }
    await wrapper.get('[data-inbox-tab=jobs]').trigger('click')
    await flushPromises()
    await wrapper.get('.jobs tbody button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-inbox-tab=messages]').attributes('aria-current')).toBe('page')
    expect(wrapper.get('.message-body').text()).toBe(item.body)
    expect(wrapper.find('.inbox-delivery-dialog').exists()).toBe(version === 1)
  }
)
