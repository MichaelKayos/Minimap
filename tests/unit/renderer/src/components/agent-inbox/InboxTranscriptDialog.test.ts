import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defaultDeliverySettings } from '@src/shared/agent-inbox/delivery'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import InboxMessageDeliveries from '@src/renderer/src/components/agent-inbox/InboxMessageDeliveries.vue'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'

const sessionId = sid('aaaa0000-0000-4000-8000-000000000001')
const id = 'aaaa0000-0000-4000-8000-000000000002'
const threadId = 'aaaa0000-0000-4000-8000-000000000003'
const message: InboxMessage = {
  id,
  threadId,
  kind: 'question',
  from: 'human:owner',
  to: ['agent:pruefer'],
  createdAt: '2026-12-11T00:00:00Z',
  correlationId: id,
  expectsResponse: true,
  references: [],
  replyTo: null,
  body: 'Bitte prüfen',
  fingerprint: 'version',
  isNew: false
}

describe('Verlauf einer Inbox-Session', () => {
  it('öffnet den Verlauf aus der Zustellung lesend und kehrt zurück', async () => {
    const { wrapper, pinia, api } = mountWithApp(InboxMessageDeliveries, {
      props: { message },
      language: 'de',
      api: {
        inbox: {
          transcript: vi.fn().mockResolvedValue({
            ok: true,
            history: [{ kind: 'message', role: 'assistant', text: '<em>Geprüft.</em>' }]
          })
        }
      }
    })
    useInboxDelivery(pinia).snapshot = {
      revision: 1,
      deliveries: [
        {
          id,
          messageId: id,
          threadId,
          recipient: 'pruefer',
          status: 'completed',
          attempt: 1,
          updatedAt: 0,
          sessionId
        }
      ],
      settings: defaultDeliverySettings,
      pausedThreads: [],
      authStatus: 'signed-in',
      journalAvailable: true
    }

    try {
      await flushPromises()
      await wrapper.get('.delivery-button').trigger('click')
      await wrapper.get('.delivery-actions button').trigger('click')
      await flushPromises()
      expect(api.inbox.transcript).toHaveBeenCalledWith(sessionId)
      const dialog = wrapper.get('.inbox-transcript-dialog')
      expect(dialog.text()).toContain('nur lesen')
      expect(dialog.get('pre').text()).toBe('<em>Geprüft.</em>')
      expect(dialog.find('em').exists()).toBe(false)
      expect(dialog.findAll('footer button').map((button) => button.text())).toEqual(['Zurück', 'Schließen'])
      await dialog.get('footer button').trigger('click')
      expect(wrapper.find('.inbox-transcript-dialog').exists()).toBe(false)
      expect(wrapper.find('.inbox-delivery-dialog').exists()).toBe(true)
    } finally {
      wrapper.unmount()
    }
  })
})
