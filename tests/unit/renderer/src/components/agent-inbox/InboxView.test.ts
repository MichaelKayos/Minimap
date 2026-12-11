import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import InboxView from '@src/renderer/src/components/agent-inbox/InboxView.vue'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { mountWithApp } from '@tests/unit/mount'

const threadId = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
const messageId = 'f5163bae-6909-43bd-bcd1-b8d667981722'
const timestamp = '2026-12-11T11:00:00Z'

const message: InboxMessage = {
  id: messageId,
  threadId,
  from: 'agent:reviewer',
  to: ['human:owner'],
  kind: 'question',
  createdAt: timestamp,
  correlationId: messageId,
  replyTo: null,
  expectsResponse: true,
  references: [],
  body: '**Dieser Inhalt** ![Bild](https://example.invalid/bild.png) <img src="https://example.invalid/roh.png">',
  fingerprint: 'hash',
  isNew: true
}

const example: InboxSnapshot = {
  revision: 1,
  baseline: 1,
  threads: [
    {
      id: threadId,
      title: 'Projektübergabe',
      createdAt: timestamp,
      createdBy: 'agent:reviewer',
      participants: ['agent:reviewer', 'human:owner'],
      lifecycle: 'open',
      mode: 'addressed',
      references: [{ kind: 'ticket', path: '.scratch/planung/issues/12-review.md' }],
      body: '',
      messages: [message]
    },
    {
      id: '90d5db45-9f4f-4f2e-bdac-ed944b8aeeb3',
      title: 'Alte Aufgabe',
      createdAt: timestamp,
      createdBy: 'human:owner',
      participants: ['human:owner'],
      lifecycle: 'archived',
      mode: 'addressed',
      references: [],
      body: '',
      messages: []
    }
  ],
  profiles: [
    {
      id: 'reviewer',
      name: 'Prüfer',
      provider: 'claude-code',
      description: 'Prüft die Nachrichten.',
      activation: 'addressed',
      capabilityProfile: 'read-only',
      allowedTargets: ['human:owner'],
      body: '',
      model: 'default',
      effort: 'default',
      maxConcurrentRuns: 1
    }
  ],
  diagnostics: []
}
let mounted: VueWrapper | undefined

async function show(snapshot: InboxSnapshot, language: 'de' | 'en' = 'de') {
  const { wrapper, pinia, api } = mountWithApp(InboxView, {
    api: { inbox: { list: vi.fn().mockResolvedValue(snapshot) } },
    language
  })
  mounted = wrapper
  useInboxStore(pinia).follow()
  await flushPromises()
  return { wrapper, api }
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe('Inbox lesen', () => {
  it('zeigt offene Chats und findet Teilnehmer und Referenzen ohne Volltextsuche', async () => {
    const { wrapper } = await show(example)
    const list = wrapper.get('.chat-list')
    expect(list.text()).toContain('Projektübergabe')
    expect(list.text()).not.toContain('Alte Aufgabe')
    for (const match of ['Prüfer', 'planung #12']) {
      await wrapper.get('input[type="search"]').setValue(match)
      expect(list.text()).toContain('Projektübergabe')
    }
    await wrapper.get('input[type="search"]').setValue('Dieser Inhalt')
    expect(list.text()).toBe('Keine Treffer')
  })

  it('hält Lesezeichen und Fragen unabhängig und zeigt das Archiv im eigenen Filter', async () => {
    const { wrapper } = await show(example)
    const filter = (name: string) =>
      wrapper.findAll('.filter-options button').find((button) => button.text().startsWith(name))!
    await filter('Ungelesen').trigger('click')
    await wrapper.get('.chat-item').trigger('click')
    expect(wrapper.find('.chat-item').exists()).toBe(false)
    await filter('Braucht dich').trigger('click')
    expect(wrapper.get('.chat-item').text()).toContain('braucht dich')
    await filter('Archiv').trigger('click')
    expect(wrapper.get('.chat-item').text()).toContain('Alte Aufgabe')
  })

  it('rendert Markdown ohne aktive HTML-Elemente oder Bilder und klappt Details daneben auf', async () => {
    const { wrapper } = await show(example)
    const body = wrapper.get('.message-body')
    expect(body.get('strong').text()).toBe('Dieser Inhalt')
    expect(body.find('img').exists()).toBe(false)
    expect(body.text()).toContain('<img src="https://example.invalid/roh.png">')
    await wrapper.get('button[aria-expanded]').trigger('click')
    const details = wrapper.get('.thread-details')
    expect(details.text()).toContain('bei Adressierung')
    expect(wrapper.get('.message-body').text()).toBe(body.text())
    await details.get('button[aria-label="Details schließen"]').trigger('click')
    expect(wrapper.find('.thread-details').exists()).toBe(false)
  })

  it('meldet den leeren Zustand auf Englisch und nimmt neue Nachrichten im laufenden Fenster an', async () => {
    const { wrapper, api } = await show({ ...example, revision: 0, threads: [] }, 'en')
    expect(wrapper.findAll('.empty button').map((button) => button.text())).toEqual(['New chat', 'Create agent'])
    api.emit('inbox.changed', example)
    await flushPromises()
    expect(wrapper.get('.chat-item').text()).toContain('1 new')
    expect(wrapper.get('.message-head').text()).toContain('Question')
  })
})
