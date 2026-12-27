import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import { initialMemory, type InboxMemory } from '@src/shared/agent-inbox/view-memory'
import InboxView from '@src/renderer/src/components/agent-inbox/InboxView.vue'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxViewStore } from '@src/renderer/src/stores/inbox-view'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useViewStore } from '@src/renderer/src/stores/view'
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

async function show(snapshot: InboxSnapshot, language: 'de' | 'en' = 'de', attach = false) {
  const { wrapper, pinia, api } = mountWithApp(InboxView, {
    api: {
      inbox: { list: vi.fn().mockResolvedValue(snapshot) },
      inboxExchange: { run: vi.fn().mockResolvedValue({ state: 'templates', items: [] }) },
      inboxJobs: { list: vi.fn().mockResolvedValue({ value: [] }) },
      inboxAccess: { list: vi.fn().mockResolvedValue({ value: { trust: 'approval', grants: [] } }) },
      host: { id: 'win32' }
    },
    language,
    attach
  })
  mounted = wrapper
  useInboxStore(pinia).follow()
  await flushPromises()
  return { wrapper, api, pinia }
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe('Inbox lesen', () => {
  it('lässt die Navigation erst nach der Wiederherstellung der Ansicht zu', async () => {
    let restore!: (value: InboxMemory) => void
    const viewMemory = vi.fn(
      () =>
        new Promise<InboxMemory>((resolve) => {
          restore = resolve
        })
    )
    const { wrapper, pinia } = mountWithApp(InboxView, {
      api: {
        inbox: { list: vi.fn().mockResolvedValue(example), viewMemory },
        inboxAccess: { list: vi.fn().mockResolvedValue({ value: { trust: 'approval', grants: [] } }) }
      }
    })
    mounted = wrapper
    useInboxStore(pinia).follow()
    await flushPromises()
    const agents = wrapper.get('[data-inbox-tab=agents]')
    expect(agents.attributes('disabled')).toBeDefined()
    restore(initialMemory())
    await flushPromises()
    expect(agents.attributes('disabled')).toBeUndefined()
    await agents.trigger('click')
    expect(wrapper.find('.agent-directory').exists()).toBe(true)
  })
  it('zeigt die Vorschau als Text und eine Ticketreferenz nur einmal je Entscheidung', async () => {
    const data = structuredClone(example)
    const thread = data.threads[0]!
    const item = thread.messages[0]!
    item.kind = 'decision_request'
    item.references = [...thread.references]
    const { wrapper } = await show(data)
    const preview = wrapper.get('.chat-item .snippet').text()
    expect(preview).toContain('Dieser Inhalt')
    expect(preview).not.toMatch(/\*\*|!\[|https:\/\/|<img/)
    expect(wrapper.get('.message-body strong').text()).toBe('Dieser Inhalt')
    expect(wrapper.findAll('.timeline .reference')).toHaveLength(1)
    expect(wrapper.find('.inbox-question .reference').exists()).toBe(true)
  })
  it('speichert mehrere Labels und Filter und bietet verlinkte lokale Zähler ohne Modell an', async () => {
    const { wrapper, api } = await show(example)
    expect(api.inbox.archiveInactive).not.toHaveBeenCalled()
    await wrapper.get('.conversation button[aria-expanded]').trigger('click')
    await wrapper.get('.labels select').setValue('violet')
    for (const name of ['Freigabe', 'Prüfen']) {
      await wrapper.get('[name=label]').setValue(name)
      await wrapper.get('.labels form').trigger('submit')
    }
    expect(wrapper.findAll('.labels .label')).toHaveLength(2)
    expect(wrapper.get('.label button.inbox-accent').attributes('data-accent')).toBe('violet')
    expect(wrapper.get('.chat-item .inbox-accent[data-accent=violet]').text()).toContain('Freigabe')
    await wrapper.get('.label button').trigger('click')
    expect(wrapper.get('.extra').text()).toContain('Freigabe')
    await wrapper.get('.view-options').trigger('click')
    await wrapper.get('[name=saved-view]').setValue('Heute')
    await wrapper.get('.inbox-options-dialog form').trigger('submit')
    expect(api.inbox.updateView).toHaveBeenCalledWith({
      kind: 'saved',
      views: [{ name: 'Heute', filter: 'all', search: '', label: 'Freigabe' }]
    })
    await wrapper.get('.view-done').trigger('click')
    // Die Rückkehrübersicht schaltet Inbox › Nachrichten auf der Seite Einstellungen ein (app-rahmen/87).
    useInboxViewStore().configure({ overview: true })
    await flushPromises()
    expect(wrapper.get('.overview').text()).toContain('Braucht dich 1')
    await wrapper.get('.overview .button').trigger('click')
    expect(wrapper.get('.filter-options [aria-pressed=true]').text()).toContain('Braucht dich')
    await wrapper.get('.overview .icon-button').trigger('click')
    expect(wrapper.find('.overview').exists()).toBe(false)
    expect(api.inbox.sendMessage).not.toHaveBeenCalled()
  })

  it('liest nur die gewählte Nachricht und lässt ihre Frage offen', async () => {
    const { wrapper, api } = await show(example)
    await wrapper.get('.message .mark').trigger('click')
    expect(api.inbox.updateView).toHaveBeenCalledWith({ kind: 'read', ids: [messageId], read: true })
    expect(wrapper.get('.chat-item').text()).toContain('braucht dich')
    expect(wrapper.get('.chat-item').text()).not.toContain('1 neu')
    api.emit('inbox.viewChanged', { kind: 'read', ids: [messageId], read: false })
    await flushPromises()
    expect(wrapper.get('.chat-item').text()).toContain('1 neu')
  })

  it('heftet eine Unterhaltung an und schützt die Tastatureingabe im Suchfeld', async () => {
    const { wrapper } = await show(example)
    await wrapper.get('.pin').trigger('click')
    await wrapper.findAll('.filter-options button')[2]!.trigger('click')
    expect(wrapper.get('.group-label').text()).toBe('Angeheftet')
    await wrapper.get('.search').trigger('keydown', { key: 'n', ctrlKey: true })
    expect(wrapper.find('.new-inbox-chat').exists()).toBe(false)
    await wrapper.get('.chat-item').trigger('keydown', { key: 'n', ctrlKey: true })
    expect(wrapper.find('.new-inbox-chat').exists()).toBe(true)
  })

  it('wählt bei offenen Fragen die Aktionsliste und führt mehrere Einträge getrennt', async () => {
    const second = { ...message, id: '8aacae27-9f4f-4f2e-bdac-ed944b8aeeb3' }
    const { wrapper } = await show({ ...example, threads: [{ ...example.threads[0]!, messages: [message, second] }] })
    expect(wrapper.get('.filter-options [aria-pressed=true]').text()).toContain('Braucht dich')
    expect(wrapper.findAll('.chat-item')).toHaveLength(2)
    await wrapper.findAll('.chat-item')[1]!.trigger('click')
    expect(wrapper.findAll('.chat-item[aria-current]')).toHaveLength(1)
    expect(wrapper.findAll('.chat-item')[1]!.attributes('aria-current')).toBe('true')
  })

  it('behält Dichte und Breite beim Wechsel zwischen den Reitern', async () => {
    const { wrapper } = await show(example)
    await wrapper.get('.view-options').trigger('click')
    await wrapper.get('[data-density=compact]').trigger('click')
    await wrapper.get('input[type=range]').setValue('380')
    await wrapper.get('.view-done').trigger('click')
    expect(wrapper.find('.snippet').exists()).toBe(false)
    await wrapper.get('[data-inbox-tab=jobs]').trigger('click')
    await wrapper.get('[data-inbox-tab=messages]').trigger('click')
    expect(wrapper.find('.snippet').exists()).toBe(false)
    await wrapper.get('.view-options').trigger('click')
    expect(wrapper.get('[data-density=compact]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get<HTMLInputElement>('input[type=range]').element.value).toBe('380')
  })

  it('der Reiter „Einstellungen“ öffnet die Seite Einstellungen bei Inbox › Nachrichten, ohne Reiter zu merken', async () => {
    const { wrapper, api } = await show(example)
    vi.mocked(api.inbox.updateView).mockClear()
    await wrapper.get('[data-inbox-tab=settings]').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
    expect(useSettingsPageStore().section).toBe('inbox-messages')
    expect(api.inbox.updateView).not.toHaveBeenCalled()
    expect(wrapper.find('[data-inbox-tab=settings]').attributes('aria-current')).toBeUndefined()
  })

  it('„Kommunikation“ im Verzeichnis der Agenten öffnet Inbox › Kommunikation auf der Seite Einstellungen', async () => {
    const { wrapper } = await show(example)
    await wrapper.get('[data-inbox-tab=agents]').trigger('click')
    const rights = wrapper.findAll('.agent-directory button').find((button) => button.text() === 'Kommunikation')
    await rights!.trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
    expect(useSettingsPageStore().section).toBe('inbox-communication')
  })

  it('wertet reine Agentenwechsel nicht als ungelesene Nachricht', async () => {
    const { wrapper } = await show({
      ...example,
      threads: [{ ...example.threads[0]!, messages: [{ ...message, to: ['agent:tester'] }] }]
    })
    expect(wrapper.get('.filter-options [aria-pressed=true]').text()).toContain('Alle')
    expect(wrapper.get('.chat-item').text()).not.toContain('1 neu')
  })

  it('findet die konkrete Nachricht und entfernt einen Suchoperator', async () => {
    const { wrapper, api } = await show(example)
    vi.mocked(api.inbox.search).mockResolvedValue([{ threadId, messageId, excerpt: 'Dieser Inhalt' }])
    const input = wrapper.get<HTMLInputElement>('.search')
    await input.setValue('from:reviewer Inhalt')
    await flushPromises()
    expect(api.inbox.search).toHaveBeenCalledWith({ query: 'from:reviewer inhalt' })
    expect(wrapper.get('.chat-item mark').text()).toBe('Inhalt')
    await wrapper.get('.chat-item').trigger('click')
    expect(wrapper.get('.chat-item').attributes('aria-current')).toBe('true')
    await wrapper.get('.chips button').trigger('click')
    expect(input.element.value).toBe('Inhalt')
    vi.mocked(api.inbox.search).mockResolvedValue([])
    await input.setValue('Nicht vorhanden')
    await flushPromises()
    expect(wrapper.get('.chat-list').text()).toBe('Keine Treffer')
  })
  it('entfernt die vertagte Frage aus der Aktionsliste und zeigt sie fällig einmal an', async () => {
    const { wrapper, api } = await show(example)
    vi.mocked(api.inbox.defer).mockResolvedValue(true)
    await wrapper.get('.defer').trigger('click')
    await wrapper.get('[data-delay=half]').trigger('click')
    await flushPromises()
    expect(api.inbox.defer).toHaveBeenCalledWith({ threadId, messageId, until: expect.any(Number) })
    api.emit('inbox.deferralsChanged', { revision: 1, entries: { [messageId]: Date.now() + 1800000 } })
    await flushPromises()
    expect(wrapper.findAll('.chat-item')).toHaveLength(0)
    await wrapper.get('.view-options').trigger('click')
    await wrapper.get('[data-filter=later]').trigger('click')
    expect(wrapper.get('.waiting').text()).toContain('Vertagt bis')
    await wrapper.get('.waiting button').trigger('click')
    expect(api.inbox.defer).toHaveBeenLastCalledWith({ threadId, messageId, until: null })
    api.emit('inbox.deferralsChanged', { revision: 2, entries: {} })
    await flushPromises()
    await wrapper.get('.filter-options button').trigger('click')
    expect(wrapper.findAll('.chat-item')).toHaveLength(1)
    expect(wrapper.get('.inbox-question').text()).toContain('braucht dich')
  })

  it('Strg+F fokussiert die Suche der Inbox, solange sie vorn liegt, auch aus einem Eingabefeld (suche/07, Q13)', async () => {
    const { wrapper, pinia } = await show(example, 'de', true)
    const ctrlF = (target: Element = document.body) => {
      const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true })
      target.dispatchEvent(event)
      return event
    }
    const search = wrapper.get('input[type="search"]')
    expect(search.attributes('aria-keyshortcuts')).toBe('Control+F')
    expect(wrapper.get('.search-field kbd').text()).toBe('Ctrl+F')
    expect(ctrlF().defaultPrevented).toBe(false)
    expect(document.activeElement).not.toBe(search.element)

    await useViewStore(pinia).navigate({ type: 'page', kind: 'inbox' })
    const field = document.createElement('input')
    document.body.append(field)
    expect(ctrlF(field).defaultPrevented).toBe(true)
    await flushPromises()
    expect(document.activeElement).toBe(search.element)
    field.remove()
  })

  it('hält Lesezeichen und Fragen unabhängig und zeigt das Archiv im eigenen Filter', async () => {
    const { wrapper } = await show(example)
    const filter = (name: string) =>
      wrapper.findAll('.filter-options button').find((button) => button.text().startsWith(name))!
    await filter('Ungelesen').trigger('click')
    await wrapper.get('.chat-item').trigger('click')
    expect(wrapper.get('.chat-item').text()).toContain('1 neu')
    await filter('Braucht dich').trigger('click')
    expect(wrapper.get('.chat-item').text()).toContain('braucht dich')
    await wrapper.get('.view-options').trigger('click')
    await wrapper.get('[data-filter=archive]').trigger('click')
    expect(wrapper.get('.chat-item').text()).toContain('Alte Aufgabe')
  })

  it('rendert Markdown ohne aktive HTML-Elemente oder Bilder und klappt Details daneben auf', async () => {
    const { wrapper } = await show(example)
    const body = wrapper.get('.message-body')
    expect(body.get('strong').text()).toBe('Dieser Inhalt')
    expect(body.find('img').exists()).toBe(false)
    expect(body.text()).toContain('<img src="https://example.invalid/roh.png">')
    await wrapper.get('.conversation button[aria-expanded]').trigger('click')
    const details = wrapper.get('.thread-details')
    expect(details.text()).toContain('bei Adressierung')
    expect(wrapper.get('.message-body').text()).toBe(body.text())
    await details.get('button[aria-label="Details schließen"]').trigger('click')
    expect(wrapper.find('.thread-details').exists()).toBe(false)
  })

  it('meldet den leeren Zustand auf Englisch und nimmt neue Nachrichten im laufenden Fenster an', async () => {
    const { wrapper, api } = await show({ ...example, revision: 0, threads: [] }, 'en')
    expect(wrapper.findAll('.empty button').map((button) => button.text())).toEqual(['New conversation'])
    api.emit('inbox.changed', example)
    await flushPromises()
    expect(wrapper.get('.chat-item').text()).toContain('1 new')
    expect(wrapper.get('.message-head').text()).toContain('Question')
  })
})
