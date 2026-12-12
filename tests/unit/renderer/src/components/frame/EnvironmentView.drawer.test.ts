import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import { single } from '@src/renderer/src/frame/layout'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import EnvironmentDialogs from '@src/renderer/src/components/dialogs/EnvironmentDialogs.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { startSessionDrag } from '@src/renderer/src/explorer/file-drag'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkspaceSwitcherStore } from '@src/renderer/src/stores/workspace-switcher'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'

/** Was eigene Tests hat oder happy-dom nicht kann (xterm), bleibt außen vor; die Übersicht ist echt. */
const stubs = {
  SessionTile: true,
  TerminalPane: true,
  ShellTerminal: true,
  FileExplorer: true,
  WorkflowView: true,
  SessionPicker: true,
  FilePreview: true,
  ReadingView: true,
  ArchiveList: true,
  SidePanel: true
}
const environment: Environment = { name: 'demo', path: '/projekte/demo' } as Environment
const review = session({ id: 'a', title: 'Review', status: 'needs-you', location: 'background' })

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function view(realSidebar = false) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
  const { wrapper } = mountWithApp(EnvironmentView, {
    props: { environment },
    api: {
      sessions: { list: () => Promise.resolve({ revision: 1, sessions: [review] }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    pinia,
    stubs: { ...stubs, SidePanel: !realSidebar, Teleport: false },
    attach: true
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, terminals: useTerminalsStore() }
}

describe('EnvironmentView: Schublade und Fokus im Arbeitsbereich (app-rahmen/51)', () => {
  async function narrowView() {
    const mounted = await view()
    const drawer = useDrawerStore()
    drawer.narrow = true
    drawer.open = true
    await nextTick()
    return { ...mounted, drawer }
  }

  it('„Alle Sessions“ schließt die Schublade, und der Fokus kommt zurück ins Raster', async () => {
    const { wrapper, drawer } = await narrowView()
    void useViewStore().navigate({ type: 'page', kind: 'archive' })
    await flushPromises()
    await useSidebarActions().allSessions()
    await flushPromises()
    expect(drawer.visible).toBe(false)
    expect(drawer.focusWorkspace).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('.overview h1').element)
  })

  it('eine Session aus dem Baum öffnet die Detailansicht und schließt die Schublade', async () => {
    const { wrapper, drawer } = await narrowView()
    void useViewStore().navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    await flushPromises()
    drawer.open = true
    await useSidebarActions().open(review)
    await flushPromises()
    expect(useViewStore().view.kind).toBe('detail')
    expect(useViewStore().activeTerminal).toBe(review.id)
    expect(drawer.visible).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('.item-detail .field').element)
  })

  it('ohne offene Schublade setzt Schließen keine Marke', async () => {
    await view()
    const drawer = useDrawerStore()
    drawer.close({ focusWorkspace: true })
    expect(drawer.focusWorkspace).toBe(false)
  })

  it('Esc schließt die Schublade, der Fokus geht an den Knopf', async () => {
    const { drawer } = await narrowView()
    const focusToggle = vi.fn()
    drawer.handleFocus(focusToggle)
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    window.dispatchEvent(escape)
    expect(escape.defaultPrevented).toBe(true)
    expect(drawer.visible).toBe(false)
    expect(focusToggle).toHaveBeenCalledOnce()
  })

  it('die rechte Schublade sperrt den Arbeitsbereich und gibt den Fokus an ihren Knopf zurück', async () => {
    const { wrapper } = await view()
    const drawer = useDrawerStore()
    const focusToggle = vi.fn()
    drawer.handleRightFocus(focusToggle)
    drawer.narrow = true
    drawer.toggleRight()
    await nextTick()
    expect(drawer.visible).toBe(false)
    expect(drawer.rightDrawerVisible).toBe(true)
    expect(wrapper.get('.workspace').attributes('inert')).toBeDefined()

    await wrapper.get('.sidebar-scrim').trigger('click')
    expect(drawer.rightExpanded).toBe(false)
    expect(wrapper.get('.workspace').attributes('inert')).toBeUndefined()
    expect(focusToggle).toHaveBeenCalledOnce()
  })

  it('verschiebt eine Session aus dem behaltenen Workspace, ohne ihr Terminal neu anzulegen', async () => {
    const { terminals } = await view()
    const main = useViewStore()
    const sidebar = useRightSidebarStore()
    await main.open({ kind: 'session', id: review.id, reading: false })
    await main.park()
    const open = terminals.openIds

    await sidebar.showSession(review)
    expect(main.view.kind).toBe('grid')
    expect(main.retainedPanes).toHaveLength(0)
    expect(sidebar.terminalId).toBe(review.id)
    expect(terminals.openIds).toBe(open)

    await sidebar.toWorkspace()
    expect(sidebar.sessionId).toBeUndefined()
    expect(main.paneOfTerminal(review.id)).toBeDefined()
    expect(terminals.openIds).toBe(open)
  })

  it('leert die rechte Seitenleiste und fokussiert die Aktionen, ohne ein Terminal zu beenden', async () => {
    const { wrapper, terminals } = await view()
    const sidebar = useRightSidebarStore()
    const shells = useShellsStore()
    const panel = wrapper.get('#environment-right-sidebar')
    await sidebar.showSession(review)
    await nextTick()
    await panel.get('.clear-sidebar').trigger('click')
    expect(sidebar.sessionId).toBeUndefined()
    expect(terminals.openIds).toContain(review.id)
    expect(useDrawerStore().rightExpanded).toBe(true)
    expect(document.activeElement).toBe(panel.get('.empty-actions button').element)

    const id = shells.create()
    sidebar.showShell(id)
    await nextTick()
    await panel.get('.clear-sidebar').trigger('click')
    expect(sidebar.shellId).toBeUndefined()
    expect(shells.byId(id)?.state).toBe('open')
    expect(panel.find('.empty-actions').exists()).toBe(true)
  })

  it('öffnet die rechte Seitenleiste erst beim Loslassen einer eigenen Session', async () => {
    const { wrapper, terminals } = await view()
    const drawer = useDrawerStore()
    const data = new DataTransfer()
    const item = { sessionId: review.id }
    startSessionDrag(data, item.sessionId)
    useDragStore().contentDragStarted(item, true)
    await vi.waitFor(() => expect(wrapper.find('.right-sidebar-drop').exists()).toBe(true))

    const target = wrapper.get('.right-sidebar-drop')
    await target.trigger('drop', { dataTransfer: new DataTransfer() })
    expect(drawer.rightExpanded).toBe(false)

    useDragStore().contentDragStarted(item, true)
    await vi.waitFor(() => expect(wrapper.find('.right-sidebar-drop').exists()).toBe(true))
    await wrapper.get('.right-sidebar-drop').trigger('drop', { dataTransfer: data })
    expect(useRightSidebarStore().sessionId).toBe(review.id)
    expect(drawer.rightExpanded).toBe(true)
    expect(terminals.openIds).toContain(review.id)
  })

  it('zieht eine laufende Session aus der rechten Schublade zurück, ohne ihr Terminal neu anzulegen', async () => {
    const { wrapper, terminals } = await view()
    const sidebar = useRightSidebarStore()
    const drawer = useDrawerStore()
    drawer.narrow = true
    await sidebar.showSession(review)
    await nextTick()
    const open = terminals.openIds
    const data = new DataTransfer()

    await wrapper.get('.sidebar-handle').trigger('dragstart', { dataTransfer: data })
    const workspace = wrapper.get('.workspace')
    await vi.waitFor(() => expect(workspace.attributes('inert')).toBeUndefined())
    await workspace.trigger('dragover', { dataTransfer: data })
    expect(workspace.find('.workspace-sidebar-drop').exists()).toBe(true)
    await workspace.trigger('drop', { dataTransfer: data })
    await flushPromises()

    expect(sidebar.sessionId).toBeUndefined()
    expect(drawer.rightDrawerVisible).toBe(false)
    expect(useViewStore().paneOfTerminal(review.id)).toBeDefined()
    expect(terminals.openIds).toBe(open)
  })
})

it('der Workspace-Eintrag zählt die behaltenen Felder und stellt dieselbe Anordnung wieder her', async () => {
  const { wrapper } = await view(true)
  const main = useViewStore()
  await main.open({ kind: 'file', path: 'a.md' })
  await main.open({ kind: 'file', path: 'b.md' })
  await flushPromises()
  const workspace = main.arrangement
  const pane = wrapper.get(`[data-pane="${main.activePane}"]`).element
  main.toggleMaximized()
  await main.showDetail({ kind: 'file', path: 'b.md' })
  await flushPromises()
  expect(main.maximized).toBeUndefined()
  expect(wrapper.get('.item-detail .field').element).toBe(pane)
  const row = wrapper.get('.views .view-row')
  expect(row.get('.name').text()).toBe('Workspace')
  expect(row.get('.count').text()).toBe('2')
  await row.trigger('click')
  await flushPromises()
  expect(main.view.kind).toBe('open')
  expect(main.arrangement).toBe(workspace)
  expect(wrapper.get(`[data-pane="${main.activePane}"]`).element).toBe(pane)
  expect(row.attributes('aria-current')).toBe('page')
})

it('öffnet den Workspace-Umschalter aus einem Feld vor dessen Tastaturbehandlung', async () => {
  const { wrapper } = await view()
  await useViewStore().navigate({ type: 'workspace' })
  await flushPromises()

  const opener = await vi.waitFor(() => wrapper.get<HTMLButtonElement>('button.choose-session').element)
  const heading = wrapper.get('.empty-pane header').element
  // happy-dom gibt auch für die ausgeblendete Übersicht ein Rechteck zurück.
  const overview = wrapper.get('[data-workspace-quick]').element
  vi.spyOn(overview, 'getClientRects').mockReturnValue(Object.assign([], { item: () => null }))
  const fieldHandler = vi.fn()
  opener.addEventListener('keydown', fieldHandler, { once: true })
  opener.focus()
  const keyboard = new KeyboardEvent('keydown', {
    key: 'L',
    ctrlKey: true,
    shiftKey: true,
    bubbles: true,
    cancelable: true
  })
  opener.dispatchEvent(keyboard)
  await flushPromises()

  const switcher = useWorkspaceSwitcherStore()
  expect(switcher.open).toBe(true)
  expect(switcher.anchor).toEqual({ origin: opener, element: heading, align: 'start' })
  expect(keyboard.defaultPrevented).toBe(true)
  expect(fieldHandler).not.toHaveBeenCalled()
  // Der Umschalter lädt erst mit dem ersten Öffnen im Workspace.
  await vi.dynamicImportSettled()
  const search = await vi.waitFor(() => {
    const field = document.querySelector<HTMLInputElement>('.workspace-picker input[type="search"]')
    expect(field).not.toBeNull()
    return field!
  })
  expect(document.activeElement).toBe(search)
  search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await flushPromises()
  expect(switcher.open).toBe(false)
  expect(document.activeElement).toBe(opener)
})

describe('Datei im festen Platz wählen (app-rahmen/58)', () => {
  async function pickInFixedPane() {
    const { wrapper } = await view()
    const main = useViewStore()
    const dialogs = useDialogsStore()
    await main.switchWorkspace({ ...single('p1'), fixed: true })
    const pane = main.activePane!
    const chooser = await vi.waitFor(() => wrapper.get('button.choose-file'))
    await chooser.trigger('click')
    expect(dialogs.open).toEqual({ kind: 'search', target: { pane, owner: main.restorations } })
    const chooseFile = async () => {
      wrapper.getComponent(EnvironmentDialogs).vm.$emit('openFound', 'plan.md')
      await flushPromises()
      expect(dialogs.open).toBeUndefined()
    }
    return { main, pane, chooseFile }
  }

  it('füllt den Platz, in dem die Dateisuche geöffnet wurde', async () => {
    const { main, pane, chooseFile } = await pickInFixedPane()
    await chooseFile()
    expect(main.panes).toEqual([{ kind: 'pane', id: pane, content: { kind: 'file', path: 'plan.md' } }])
  })

  it('verwirft das verspätete Ergebnis nach dem Wechsel der Ansichtszuordnung', async () => {
    const { main, pane, chooseFile } = await pickInFixedPane()
    const previous = main.restorations
    // Beim Speichern als Ansicht kann dieselbe Feld-ID eine neue Zuordnung bekommen.
    main.retainWorkspaceSlots()
    expect(main.restorations).toBeGreaterThan(previous)
    expect(main.activePane).toBe(pane)

    await chooseFile()
    expect(main.panes).toEqual([{ kind: 'pane', id: pane }])
  })
})
