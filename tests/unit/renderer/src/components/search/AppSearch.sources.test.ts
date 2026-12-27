import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import type { InboxSnapshot } from '@src/shared/agent-inbox/model'
import { absolutePath } from '@src/shared/brands'
import { fakeApi } from '@tests/unit/api-module'
import { mountWithApp } from '@tests/unit/mount'
import AppSearch from '@src/renderer/src/components/search/AppSearch.vue'
import type { SearchTab } from '@src/renderer/src/search/app-search'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxChatOpenStore } from '@src/renderer/src/stores/inbox-chat-open'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { feature, session, snapshot, ticket } from '@tests/unit/builders'

const DAY = 24 * 60 * 60 * 1000
const chats: InboxSnapshot = {
  revision: 1,
  baseline: 1,
  threads: [
    {
      id: 'c7214167-1c9a-4203-8f5c-f945d169af2d',
      title: 'Projektübergabe',
      createdAt: '2026-12-11T11:00:00Z',
      createdBy: 'human:owner',
      participants: ['human:owner'],
      lifecycle: 'archived',
      mode: 'addressed',
      references: [],
      body: '',
      messages: []
    }
  ],
  profiles: [],
  diagnostics: []
}

/** Die Suche im Ordner „Minimap“ mit Sessions, Tickets, einem Chat und einer Shell. */
function mountSearch(tab: SearchTab = 'all') {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'Minimap', path: absolutePath('/repo') }
  useStartupStore().claude = { state: 'ok' }
  useSessionsStore().sessions = [
    session({
      id: 'alt',
      title: 'Projekt alt',
      status: 'ended',
      location: 'nowhere',
      lastActivity: Date.now() - 9 * DAY
    }),
    session({ id: 'neu', title: 'Projekt neu', status: 'ended', location: 'nowhere', lastActivity: Date.now() })
  ]
  useWorkflowStateStore().snapshot = snapshot({
    features: [feature({ id: 'suche', title: 'Suche' })],
    tickets: [ticket({ path: '.scratch/suche/issues/42-ziel.md', feature: 'suche', number: '42', title: 'Ziel' })]
  })
  useInboxStore().snapshot = chats
  useShellsStore().shells = [{ id: 'sh1', state: 'open', connected: true, title: 'Projekt-Shell' }]
  useDialogsStore().openAppSearch(tab)
  const mounted = mountWithApp(AppSearch, { attach: true, pinia, props: { tab }, api: fakeApi() })
  return { ...mounted, field: mounted.wrapper.get('input').element as HTMLInputElement }
}

type Mounted = ReturnType<typeof mountSearch>
const groupNames = ({ wrapper }: Mounted) => wrapper.findAll('.group-head > span').map((head) => head.text())
const rows = ({ wrapper }: Mounted) => wrapper.findAll('[role="option"]').map((row) => row.text())

function press(target: Element, key: string, init: KeyboardEventInit = {}): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
}

async function type(mounted: Mounted, input: string): Promise<void> {
  await mounted.wrapper.get('input').setValue(input)
  await flushPromises()
}

describe('AppSearch: Sessions, Tickets, Chats und Terminals (suche/03)', () => {
  it('unter „Alle“ die Gruppen in fester Folge; alte Sessions hinten mit Wort, rechts der Kontext', async () => {
    const mounted = mountSearch()
    await type(mounted, 'projekt')
    expect(groupNames(mounted)).toEqual(['Sessions', 'Aktionen', 'Chats', 'Terminals'])
    expect(rows(mounted).slice(0, 2)).toEqual(['Projekt neubeendetOhne Ticket', 'Projekt altbeendetOhne Ticket'])
    expect(mounted.wrapper.findAll('[role="option"]')[1]!.classes()).toContain('faded')
    mounted.wrapper.unmount()
  })

  it('die Markierung bleibt, wenn sich eine Session ändert', async () => {
    const mounted = mountSearch('sessions')
    press(mounted.field, 'ArrowDown')
    await flushPromises()
    useSessionsStore().sessions = [...(useSessionsStore().sessions ?? [])]
    await flushPromises()
    expect(mounted.wrapper.findAll('[role="option"]')[1]!.attributes('aria-selected')).toBe('true')
    mounted.wrapper.unmount()
  })

  it('Enter öffnet die Session im Hauptbereich', async () => {
    const mounted = mountSearch('sessions')
    const showAlone = vi.spyOn(useViewOpenStore(), 'showAlone').mockResolvedValue(false)
    press(mounted.field, 'Enter')
    await flushPromises()
    expect(showAlone).toHaveBeenCalledWith({ kind: 'session', id: 'neu', reading: true })
    mounted.wrapper.unmount()
  })

  it('„#42“ findet das Ticket; Enter öffnet es in den Ticket-Details', async () => {
    const mounted = mountSearch()
    const openTicket = vi.spyOn(useWorkflowNavigationStore(), 'openTicket').mockReturnValue()
    await type(mounted, '#42')
    expect(rows(mounted)).toEqual(['#42 ZielSuche'])
    press(mounted.field, 'Enter')
    await flushPromises()
    expect(openTicket).toHaveBeenCalledWith('.scratch/suche/issues/42-ziel.md')
    mounted.wrapper.unmount()
  })

  it('„Anforderungen importieren …“ ist eine Aktion: Enter öffnet den Dialog im Feature Backlog (workflow-board/62)', async () => {
    const mounted = mountSearch('actions')
    const showFeatures = vi.spyOn(useWorkflowNavigationStore(), 'showFeatures').mockReturnValue()
    await type(mounted, 'Anforderungen importieren')
    expect(rows(mounted)[0]).toContain('Anforderungen importieren …')
    press(mounted.field, 'Enter')
    await flushPromises()
    expect(showFeatures).toHaveBeenCalledOnce()
    expect(useWorkflowDialogsStore().current).toEqual({ kind: 'import' })
    mounted.wrapper.unmount()
  })

  it('Enter öffnet einen archivierten Chat in der Inbox', async () => {
    const mounted = mountSearch('chats')
    const openChat = vi.spyOn(useInboxChatOpenStore(), 'openChat').mockResolvedValue(true)
    expect(rows(mounted)).toEqual(['Projektübergabearchiviert'])
    press(mounted.field, 'Enter')
    await flushPromises()
    expect(openChat).toHaveBeenCalledWith(chats.threads[0]!.id)
    mounted.wrapper.unmount()
  })

  it('Strg+Enter öffnet ein Terminal daneben', async () => {
    const mounted = mountSearch()
    const open = vi.spyOn(useViewOpenStore(), 'open').mockResolvedValue(false)
    await type(mounted, 'shell')
    press(mounted.field, 'Enter', { ctrlKey: true })
    await flushPromises()
    expect(open).toHaveBeenCalledWith({ kind: 'shell', shell: 'sh1' })
    mounted.wrapper.unmount()
  })

  it('beginnt nicht neu, wenn sich der Stand der Aktionen ändert: Markierung und Treffer bleiben (suche/02)', async () => {
    const mounted = mountSearch('sessions')
    await type(mounted, 'projekt')
    press(mounted.field, 'ArrowDown')
    await flushPromises()
    useStartupStore().claude = { state: 'checking' }
    await flushPromises()
    expect(mounted.wrapper.findAll('[role="option"]')[1]!.attributes('aria-selected')).toBe('true')
    expect(rows(mounted)).toHaveLength(2)
    mounted.wrapper.unmount()
  })

  it('Mod+P und Mod+F bei offener Suche beginnen in „Dateien“ und „Sessions“ neu, die Eingabe ist leer', async () => {
    const mounted = mountSearch()
    const selected = () => mounted.wrapper.get('[role="tab"][aria-selected="true"]').text()
    await type(mounted, 'projekt')
    // Mod+P kommt als Befehl des Menüs über den Dialog-Store.
    expect(useDialogsStore().openAppSearch('files')).toBe(true)
    await flushPromises()
    expect(selected()).toBe('Dateien')
    expect(mounted.field.value).toBe('')
    await type(mounted, 'projekt')
    press(mounted.field, 'f', { ctrlKey: true })
    await flushPromises()
    expect(selected()).toBe('Sessions')
    expect(mounted.field.value).toBe('')
    // Auch derselbe Reiter noch einmal: Jede Bitte zählt.
    await type(mounted, 'projekt')
    press(mounted.field, 'p', { ctrlKey: true })
    await flushPromises()
    expect(selected()).toBe('Dateien')
    expect(mounted.field.value).toBe('')
    mounted.wrapper.get('[data-tab="sessions"]').element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    useDialogsStore().openAppSearch('files')
    await flushPromises()
    expect(selected()).toBe('Dateien')
    mounted.wrapper.unmount()
  })

  it('Strg+Tab und ein Klick auf den Reiter behalten die Eingabe', async () => {
    const mounted = mountSearch()
    const selected = () => mounted.wrapper.get('[role="tab"][aria-selected="true"]').text()
    await type(mounted, 'projekt')
    press(mounted.field, 'Tab', { ctrlKey: true })
    await flushPromises()
    expect(selected()).toBe('Sessions')
    expect(mounted.field.value).toBe('projekt')
    mounted.wrapper.get('[data-tab="files"]').element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    expect(selected()).toBe('Dateien')
    expect(mounted.field.value).toBe('projekt')
    mounted.wrapper.unmount()
  })
})
