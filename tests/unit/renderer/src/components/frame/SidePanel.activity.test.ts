import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxAttentionStore } from '@src/renderer/src/stores/inbox-attention'
import { useInboxChatOpenStore } from '@src/renderer/src/stores/inbox-chat-open'
import { useInboxViewStore } from '@src/renderer/src/stores/inbox-view'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { settingDefaults } from '@src/shared/settings'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import type { MonitoredRun } from '@src/shared/contract/workflow-runs'
import type { LibraryProblem, WorkflowListing } from '@src/shared/contract/workflows'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.replaceChildren()
})

const emptyListing: WorkflowListing = { items: [], problems: [] }

async function panel(
  area: RibbonArea,
  options: {
    language?: 'de' | 'en'
    listing?: WorkflowListing
    list?: () => Promise<WorkflowListing | LibraryProblem>
  } = {}
) {
  const list = vi.fn(options.list ?? (() => Promise.resolve(options.listing ?? emptyListing)))
  const { wrapper } = mountWithApp(SidePanel, {
    props: { environmentName: 'demo', environmentPath: '/projekte/demo' },
    language: options.language ?? 'de',
    attach: true,
    api: {
      settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { '/projekte/demo': area } }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) },
      workflows: { list }
    },
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  mounted = wrapper
  useSettingsStore().follow()
  await flushPromises()
  return { wrapper, list }
}

type Panel = Awaited<ReturnType<typeof panel>>['wrapper']
const rowsOf = (wrapper: Panel, area: RibbonArea) => wrapper.findAll(`#sidebar-panel-${area} li[data-key]`)
const titles = (wrapper: Panel, area: RibbonArea) => rowsOf(wrapper, area).map((row) => row.get('.title').text())
const key = (event: string, target: Element) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: event, bubbles: true, cancelable: true }))

const owner = 'human:owner'
const today = new Date().toISOString()
const message = (id: string, threadId: string, fields: Partial<InboxMessage> = {}): InboxMessage => ({
  id,
  threadId,
  from: 'agent:qa',
  to: [owner],
  kind: 'message',
  createdAt: today,
  correlationId: id,
  replyTo: null,
  expectsResponse: false,
  references: [],
  body: 'Text',
  fingerprint: id,
  isNew: false,
  ...fields
})
const thread = (id: string, title: string, messages: InboxMessage[]) => ({
  id,
  title,
  createdAt: today,
  createdBy: owner,
  participants: [owner, 'agent:qa'],
  lifecycle: 'open' as const,
  mode: 'addressed' as const,
  references: [],
  body: '',
  messages
})
const question = message('m1', 't1', { kind: 'question', expectsResponse: true })
const answer = message('m3', 't1', {
  from: owner,
  to: ['agent:qa'],
  kind: 'response',
  replyTo: 'm1',
  correlationId: 'm1'
})
const inboxWith = (answered = false): InboxSnapshot => ({
  revision: 1,
  baseline: 1,
  threads: [
    thread('t1', 'Review', answered ? [question, answer] : [question]),
    thread('t2', 'Plan', [message('m2', 't2', { from: 'agent:planer' })])
  ],
  profiles: [],
  diagnostics: []
})

describe('Seitenleiste Inbox: „Braucht dich“ zuerst, dann die übrigen (app-rahmen/71)', () => {
  it('„Braucht dich“ als Wort in Amber, je Zeile Absender und Betreff, rechts die Zeit', async () => {
    const { wrapper } = await panel('inbox')
    useInboxStore().snapshot = inboxWith()
    await flushPromises()
    const headings = wrapper.findAll('#sidebar-panel-inbox h3')
    expect(headings.map((one) => one.text())).toEqual(['Braucht dich', 'Weitere Unterhaltungen'])
    expect(headings[0]!.classes()).toContain('status-needs-you')
    // Die Abschnitte heißen nach ihrer Überschrift: Vorleser hören das Statuswort.
    const lists = wrapper.findAll('#sidebar-panel-inbox ul')
    expect(lists.map((one) => one.attributes('aria-labelledby'))).toEqual(headings.map((one) => one.attributes('id')))
    expect(titles(wrapper, 'inbox')).toEqual(['qa: Review', 'planer: Plan'])
    expect(rowsOf(wrapper, 'inbox')[0]!.get('.meta').text()).toMatch(/\d/)
    // Dieselbe Zahl wie im Ribbon (`inbox-attention.ts`).
    expect(useInboxAttentionStore().items).toHaveLength(1)
  })

  it('ein Klick öffnet die Seite Inbox mit dem Eintrag; der offene trägt `aria-current`', async () => {
    const { wrapper } = await panel('inbox')
    useInboxStore().snapshot = inboxWith()
    await flushPromises()
    await rowsOf(wrapper, 'inbox')[0]!.trigger('click')
    await flushPromises()
    expect(useViewStore().view.kind).toBe('inbox')
    expect(useInboxAttentionStore().target).toMatchObject({ threadId: 't1', messageId: 'm1' })
    // Die Seite Inbox wählt den Eintrag (`use-inbox-navigation.ts`); hier wie sie.
    useInboxViewStore().configure({ selected: 't1', action: useInboxAttentionStore().items[0]!.id })
    await flushPromises()
    expect(rowsOf(wrapper, 'inbox').map((row) => row.attributes('aria-current'))).toEqual(['true', undefined])
    await rowsOf(wrapper, 'inbox')[1]!.trigger('click')
    await flushPromises()
    expect(useInboxChatOpenStore().request).toEqual({ threadId: 't2' })
  })

  it('beantwortet rückt der Eintrag aus „Braucht dich“ unter die übrigen', async () => {
    const { wrapper } = await panel('inbox')
    useInboxStore().snapshot = inboxWith()
    await flushPromises()
    useInboxStore().snapshot = inboxWith(true)
    await flushPromises()
    expect(wrapper.findAll('#sidebar-panel-inbox h3').map((one) => one.text())).toEqual(['Weitere Unterhaltungen'])
    expect(wrapper.find('#sidebar-panel-inbox .status-needs-you').exists()).toBe(false)
    expect(titles(wrapper, 'inbox')).toEqual(['Du: Review', 'planer: Plan'])
  })

  it('Tastatur über beide Abschnitte: ein Tabstopp, Pfeile, Pos1, Ende, Enter öffnet', async () => {
    const { wrapper } = await panel('inbox')
    useInboxStore().snapshot = inboxWith()
    await flushPromises()
    const items = () => rowsOf(wrapper, 'inbox').map((row) => row.element as HTMLElement)
    expect(items().map((item) => item.tabIndex)).toEqual([0, -1])
    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement).toBe(items()[0])
    key('ArrowDown', items()[0]!)
    expect(document.activeElement).toBe(items()[1])
    key('Home', items()[1]!)
    expect(document.activeElement).toBe(items()[0])
    key('End', items()[0]!)
    expect(document.activeElement).toBe(items()[1])
    key('Enter', items()[1]!)
    await flushPromises()
    expect(useInboxChatOpenStore().request).toEqual({ threadId: 't2' })
  })

  it('ohne Einträge „Alles erledigt“, auf Englisch aus dem Katalog', async () => {
    const { wrapper } = await panel('inbox')
    expect(wrapper.get('#sidebar-panel-inbox .side-empty').text()).toBe('Alles erledigt')
    mounted?.unmount()
    const english = await panel('inbox', { language: 'en' })
    expect(english.wrapper.get('#sidebar-panel-inbox .side-empty').text()).toBe('All done')
  })
})

const summary = (file: string, id: string, name: string) => ({
  file,
  id,
  name,
  revision: '1',
  archived: false,
  preview: { nodes: [], edges: [] }
})
const listing = {
  items: [summary('release.json', 'wa', 'Release'), summary('review.json', 'wb', 'Review')],
  problems: []
} as unknown as WorkflowListing
const run = (runId: string, workflowId: string, status: string) =>
  ({
    run: { runId, definition: { id: workflowId, name: `Lauf ${runId}` }, checkpoints: [{ state: { status } }] },
    usage: []
  }) as unknown as MonitoredRun

describe('Seitenleiste Workflows: Workflows mit ihren laufenden Läufen (app-rahmen/71)', () => {
  it('zeigt alle Workflows, darunter eingerückt die Läufe mit „Läuft“ als Wort in Blau', async () => {
    const { wrapper, list } = await panel('workflows', { listing })
    useWorkflowRunsStore().items = [run('r1', 'wa', 'running'), run('r2', 'wa', 'completed')]
    await flushPromises()
    expect(list).toHaveBeenCalled()
    expect(titles(wrapper, 'workflows')).toEqual(['Release', 'Lauf r1', 'Review'])
    const rows = rowsOf(wrapper, 'workflows')
    expect(rows[1]!.get('.meta').text()).toBe('Läuft')
    expect(rows[1]!.get('.meta').classes()).toContain('status-running')
    expect(rows[1]!.attributes('style')).toContain('--depth: 2')
    expect(rows[1]!.attributes('aria-label')).toBe('Lauf r1, Läuft')
    expect(rows[0]!.find('.ui-icon').exists()).toBe(true)
  })

  it('ein von Minimap angehaltener Lauf heißt „Angehalten“, ein von Hand pausierter „Pausiert“', async () => {
    const { wrapper } = await panel('workflows', { listing })
    const halted = run('r1', 'wa', 'paused')
    Object.assign(halted.run.checkpoints[0]!, { halt: { reason: 'fastlane', phase: 'halted', sessions: [] } })
    useWorkflowRunsStore().items = [halted, run('r2', 'wa', 'paused')]
    await flushPromises()
    const words = rowsOf(wrapper, 'workflows').flatMap((row) => row.findAll('.meta').map((meta) => meta.text()))
    expect(words).toEqual(['Angehalten', 'Pausiert'])
  })

  it('ein Klick öffnet Workflow oder Lauf; der offene Lauf trägt `aria-current`', async () => {
    const { wrapper } = await panel('workflows', { listing })
    useWorkflowRunsStore().items = [run('r1', 'wa', 'running')]
    await flushPromises()
    await rowsOf(wrapper, 'workflows')[1]!.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toMatchObject({ kind: 'workflows', run: 'r1' })
    expect(rowsOf(wrapper, 'workflows').map((row) => row.attributes('aria-current'))).toEqual([
      undefined,
      'true',
      undefined
    ])
    await rowsOf(wrapper, 'workflows')[2]!.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toMatchObject({ kind: 'workflows', definition: 'review.json' })
  })

  it('Tastatur: ein Tabstopp, Pfeile, Ende, Enter öffnet den Lauf', async () => {
    const { wrapper } = await panel('workflows', { listing })
    useWorkflowRunsStore().items = [run('r1', 'wa', 'running')]
    await flushPromises()
    const items = () => rowsOf(wrapper, 'workflows').map((row) => row.element as HTMLElement)
    expect(items().map((item) => item.tabIndex)).toEqual([0, -1, -1])
    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    key('End', items()[0]!)
    expect(document.activeElement).toBe(items()[2])
    key('ArrowUp', items()[2]!)
    expect(document.activeElement).toBe(items()[1])
    key('Enter', items()[1]!)
    await flushPromises()
    expect(useViewStore().view).toMatchObject({ kind: 'workflows', run: 'r1' })
  })

  it('ohne Workflows der Satz der Seite, auf Englisch aus dem Katalog', async () => {
    const { wrapper } = await panel('workflows')
    expect(wrapper.get('#sidebar-panel-workflows .side-empty').text()).toBe('Noch keine Workflows in diesem Projekt.')
    mounted?.unmount()
    const english = await panel('workflows', { language: 'en' })
    expect(english.wrapper.get('#sidebar-panel-workflows .side-empty').text()).toMatch(/workflow/i)
  })

  it('ein gescheitertes Laden steht als Wort da, nicht als „Noch keine Workflows“', async () => {
    const { wrapper } = await panel('workflows', { list: () => Promise.reject(new Error('weg')) })
    expect(wrapper.get('#sidebar-panel-workflows .side-empty').text()).toBe('Laden gescheitert')
    mounted?.unmount()
    const refused = await panel('workflows', { list: () => Promise.resolve({ reason: 'invalid', entry: '' }) })
    expect(refused.wrapper.get('#sidebar-panel-workflows .side-empty').text()).toBe('Laden gescheitert')
    mounted?.unmount()
    const english = await panel('workflows', { language: 'en', list: () => Promise.reject(new Error('weg')) })
    expect(english.wrapper.get('#sidebar-panel-workflows .side-empty').text()).toBe('Failed to load')
  })

  it('lädt die Bibliothek erst, wenn der Bereich zu sehen ist', async () => {
    const { list } = await panel('inbox', { listing })
    expect(list).not.toHaveBeenCalled()
  })
})
