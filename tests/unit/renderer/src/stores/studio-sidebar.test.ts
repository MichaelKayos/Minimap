import { providePluginSlots } from '@src/renderer/src/plugins'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyStudio, type StudioEntry } from '@src/shared/studio/model'
import { single } from '@src/renderer/src/frame/layout'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useReviewChatStore } from '@src/renderer/src/stores/review-chat'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioSidebarStore } from '@src/renderer/src/stores/studio-sidebar'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import { session } from '../../../builders'
import type { FakeApi } from '../../../fake-api'

let api: FakeApi

function prototype(id: string, sessionId?: string): StudioEntry {
  return {
    kind: 'editable',
    file: `f-${id}`,
    version: 'v',
    id,
    name: `Prototyp ${id}`,
    createdAt: '2026-12-12T09:00:00.000Z',
    source: { kind: 'file', path: `web/${id}.html` },
    openNotes: 0,
    ...(sessionId !== undefined && { session: sid(sessionId) })
  }
}

beforeEach(() => {
  api = fakeApi()
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  setActivePinia(createPinia())
  providePluginSlots()
  useStudioStore().snapshot = {
    ...emptyStudio(1),
    prototypes: [prototype('pr-a', 'a'), prototype('pr-b', 'b'), prototype('pr-c')]
  }
  useSessionsStore().sessions = [
    session({ id: 'a', location: 'app', status: 'free' }),
    session({ id: 'b', location: 'nowhere', status: 'ended' })
  ]
  useTerminalsStore().openIds = [sid('a')]
})

async function openPrototype(id: string): Promise<void> {
  useStudioStore().open(id)
  await flushPromises()
}

describe('Rechte Seitenleiste folgt dem Tab (design-studio/16, Q9)', () => {
  it('zeigt beim Tabwechsel die Session des Prototyps: Terminal oder Leseansicht', async () => {
    const sidebar = useRightSidebarStore()
    await openPrototype('pr-a')
    expect(sidebar.sessionId).toBe('a')
    expect(sidebar.terminalId).toBe('a')
    await openPrototype('pr-b')
    expect(sidebar.sessionId).toBe('b')
    expect(sidebar.terminalId).toBeUndefined()
    await openPrototype('pr-a')
    expect(sidebar.terminalId).toBe('a')
  })

  it('verschiebt eine Session nicht, die als Feld offen ist, und öffnet ihr Feld auf Wunsch', async () => {
    const view = useViewStore()
    const viewPanes = useViewPanesStore()
    await view.switchWorkspace(single('p1', { kind: 'session', id: sid('a'), reading: false }))
    const sidebar = useRightSidebarStore()
    const studioSidebar = useStudioSidebarStore()
    await openPrototype('pr-a')
    expect(view.page).toBe('studio')
    expect(sidebar.sessionId).toBeUndefined()
    expect(studioSidebar.card).toMatchObject({ kind: 'in-pane', session: { id: 'a' } })
    expect(viewPanes.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'session', id: 'a', reading: false }
    ])
    studioSidebar.openInPane()
    await flushPromises()
    expect(view.page).toBeUndefined()
    expect(view.activePane).toBe('p1')
  })

  it('bietet ohne Session „Session zuordnen …“ und „Neue Session …“ an, nur im Studio', async () => {
    const studioSidebar = useStudioSidebarStore()
    await openPrototype('pr-c')
    expect(studioSidebar.card).toEqual({ kind: 'no-session', prototypeId: 'pr-c', name: 'Prototyp pr-c' })
    await useViewStore().navigate({ type: 'grid' })
    expect(studioSidebar.card).toBeUndefined()
    expect(useRightSidebarStore().sessionId).toBeUndefined()
  })

  it('gibt die rechte Leiste beim Andocken eines Terminals aus dem Prüfchat frei', () => {
    const sidebar = useRightSidebarStore()
    const chat = useReviewChatStore()
    chat.selected = { path: '.scratch/demo/issues/01-test.md' }
    const shell = useShellsStore().create()
    sidebar.showShell(shell)
    expect(chat.selected).toBeUndefined()
    expect(sidebar.shellId).toBe(shell)
  })

  it('behält eine von Hand belegte Seitenleiste bis zum nächsten Tabwechsel', async () => {
    const sidebar = useRightSidebarStore()
    await openPrototype('pr-a')
    const shell = useShellsStore().create()
    sidebar.showShell(shell)
    expect(sidebar.shellId).toBe(shell)
    // Neue Sessions oder ein neuer Stand ändern daran nichts.
    useSessionsStore().sessions = [...(useSessionsStore().sessions ?? []), session({ id: 'c' })]
    await flushPromises()
    expect(sidebar.shellId).toBe(shell)
    // Derselbe Prototyp ist kein Tabwechsel.
    await openPrototype('pr-a')
    expect(sidebar.shellId).toBe(shell)
    await openPrototype('pr-b')
    expect(sidebar.shellId).toBeUndefined()
    expect(sidebar.sessionId).toBe('b')
  })

  it('folgt nur im Studio; außerhalb steht wieder, was der Nutzer hineingelegt hatte', async () => {
    const sidebar = useRightSidebarStore()
    const shell = useShellsStore().create()
    sidebar.showShell(shell)
    await openPrototype('pr-a')
    expect(sidebar.sessionId).toBe('a')
    await useViewStore().navigate({ type: 'grid' })
    expect(sidebar.followsTab).toBe(false)
    expect(sidebar.sessionId).toBeUndefined()
    expect(sidebar.shellId).toBe(shell)
    await useViewStore().navigate({ type: 'page', kind: 'studio' })
    expect(sidebar.sessionId).toBe('a')
  })

  it('übernimmt beim Leeren und Zurückholen, was gerade zu sehen ist', async () => {
    const sidebar = useRightSidebarStore()
    await openPrototype('pr-a')
    sidebar.clear()
    expect(sidebar.sessionId).toBeUndefined()
    expect(useStudioSidebarStore().state).toEqual({ kind: 'off' })
    await openPrototype('pr-b')
    expect(sidebar.sessionId).toBe('b')
  })

  it('folgt nicht mehr, wenn der letzte Tab schließt', async () => {
    const sidebar = useRightSidebarStore()
    await openPrototype('pr-a')
    const tabs = useBrowserTabsStore()
    await tabs.closeTab(tabs.activeId!)
    await flushPromises()
    expect(sidebar.sessionId).toBeUndefined()
    expect(useStudioSidebarStore().state).toEqual({ kind: 'off' })
  })
})
