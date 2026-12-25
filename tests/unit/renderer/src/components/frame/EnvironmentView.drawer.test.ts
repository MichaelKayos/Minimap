import { useGitBarStore } from '@src/renderer/src/stores/git-bar'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { EditorView } from '@codemirror/view'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import { single } from '@src/renderer/src/frame/layout'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { startSessionDrag } from '@src/renderer/src/explorer/file-drag'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useReviewChatStore } from '@src/renderer/src/stores/review-chat'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkspaceSwitcherStore } from '@src/renderer/src/stores/workspace-switcher'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'
// Die echten Module vor dem Tastaturtest laden. Vue rendert beide weiterhin erst beim Öffnen.
import '@src/renderer/src/components/frame/EmptyPane.vue'
import '@src/renderer/src/components/frame/WorkspaceSwitcher.vue'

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

async function view(realSidebar = false, withFile = false) {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
  const { wrapper, api } = mountWithApp(EnvironmentView, {
    props: { environment },
    api: {
      sessions: { list: () => Promise.resolve({ revision: 1, sessions: [review] }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    pinia,
    stubs: { ...stubs, FilePreview: !withFile, SidePanel: !realSidebar, Teleport: false },
    attach: true
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api, terminals: useTerminalsStore() }
}

vi.mock(
  '@src/renderer/src/preview/renderer',
  async () => (await import('../preview/file-preview-worker.testutil')).rendererMock
)
describe('Fokusmodus der Markdown-Datei', () => {
  const key = (key: string, shortcut = false) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: shortcut, shiftKey: shortcut, cancelable: true }))

  async function fileView() {
    const { wrapper, terminals, api } = await view(false, true)
    const main = useViewStore()
    const mainTabs = useViewTabsStore()
    const mainOpen = useViewOpenStore()
    await mainTabs.showWorkspace()
    await mainOpen.open({ kind: 'session', id: review.id, reading: false })
    await mainOpen.open({ kind: 'file', path: 'plan.md' })
    await flushPromises()
    api.emit('preview.update', {
      slot: main.activePane!,
      path: 'plan.md',
      preview: { kind: 'text', text: 'Titel', hash: 'h', truncated: false }
    })
    await flushPromises()
    return { wrapper, terminals, main }
  }

  it('bewahrt Terminal und Entwurf und gibt nach dem Overlay den Fokus an den Editor zurück', async () => {
    const { wrapper, terminals, main } = await fileView()
    const ids = terminals.openIds
    expect(ids).toContain(review.id)
    const terminal = wrapper.get('terminal-pane-stub').element
    const layout = main.arrangement
    await wrapper.get('[data-mode=source]').trigger('click')
    await vi.dynamicImportSettled()
    const editor = EditorView.findFromDOM(wrapper.get<HTMLElement>('.cm-editor').element)!
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: 'Ungespeichert' } })
    editor.focus()
    key('Y', true)
    await flushPromises()
    expect(useViewPanesStore().maximized).toBe(main.activePane)
    expect(wrapper.get('#environment-explorer').isVisible()).toBe(false)
    expect(wrapper.get('terminal-pane-stub').element).toBe(terminal)
    const overlays = useOverlaysStore()
    const dialog = overlays.open('dialog')
    key('Escape')
    await nextTick()
    expect(useViewPanesStore().maximized).toBe(main.activePane)
    overlays.close(dialog)
    wrapper.get<HTMLElement>('.file-preview .body').element.focus()
    key('Escape')
    await flushPromises()
    expect(useViewPanesStore().maximized).toBeUndefined()
    expect(wrapper.get('#environment-explorer').isVisible()).toBe(true)
    expect(main.arrangement).toBe(layout)
    expect(document.activeElement).toBe(editor.contentDOM)
    expect(editor.state.doc.toString()).toBe('Ungespeichert')
    expect(wrapper.find('.file-preview .dirty').exists()).toBe(true)
    expect(terminals.openIds).toBe(ids)
    expect(wrapper.get('terminal-pane-stub').element).toBe(terminal)
  })

  it('öffnet eine zuvor sichtbare rechte Spalte wieder und beendet den Modus beim Verlassen', async () => {
    const { wrapper, main } = await fileView()
    const drawer = useDrawerStore()
    drawer.revealRight()
    key('Y', true)
    await nextTick()
    expect(drawer.rightExpanded).toBe(false)
    key('Y', true)
    await nextTick()
    expect(drawer.rightExpanded).toBe(true)
    await wrapper.get('button.document-focus').trigger('click')
    await main.navigate({ type: 'grid' })
    await flushPromises()
    expect(drawer.rightExpanded).toBe(true)
    expect(wrapper.get('#environment-explorer').isVisible()).toBe(true)
  })

  it('erhält ein bereits maximiertes Feld und den Fokus des Schalters', async () => {
    const { wrapper, main } = await fileView()
    useViewPanesStore().toggleMaximized()
    await nextTick()
    const button = wrapper.get<HTMLButtonElement>('button.document-focus')
    button.element.focus()
    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('true')
    key('Escape')
    await flushPromises()
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(document.activeElement).toBe(button.element)
    expect(useViewPanesStore().maximized).toBe(main.activePane)
    key('Escape')
    expect(useViewPanesStore().maximized).toBeUndefined()
  })
})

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

  it('eine Session aus dem Baum öffnet im losen Tab und schließt die Schublade', async () => {
    const { wrapper, drawer } = await narrowView()
    void useViewStore().navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    await flushPromises()
    drawer.open = true
    await useSidebarActions().open(review)
    await flushPromises()
    expect(useViewTabsStore().frontTab?.kind).toBe('loose')
    expect(useViewStore().activeTerminal).toBe(review.id)
    expect(drawer.visible).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('.field.alone').element)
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
    const mainTabs = useViewTabsStore()
    const mainOpen = useViewOpenStore()
    const mainPanes = useViewPanesStore()
    const sidebar = useRightSidebarStore()
    await mainOpen.open({ kind: 'session', id: review.id, reading: false })
    await main.navigate({ type: 'grid' })
    const open = terminals.openIds

    await sidebar.showSession(review)
    expect(main.view.kind).toBe('grid')
    expect(mainPanes.retainedPanes).toHaveLength(0)
    expect(sidebar.terminalId).toBe(review.id)
    expect(terminals.openIds).toBe(open)

    await sidebar.toWorkspace()
    expect(sidebar.sessionId).toBeUndefined()
    expect(mainTabs.paneOfTerminal(review.id)).toBeDefined()
    expect(terminals.openIds).toBe(open)
  })

  it('blendet die leere Seitenleiste aus, solange der Prüfchat dort Eingaben annimmt', async () => {
    const { wrapper } = await view()
    const chat = useReviewChatStore()
    chat.open('.scratch/demo/issues/01-test.md')
    await nextTick()
    const panel = wrapper.get('#environment-right-sidebar')
    expect(panel.get('.empty-sidebar').isVisible()).toBe(false)
    chat.close()
    useDrawerStore().revealRight()
    await nextTick()
    expect(panel.get('.empty-sidebar').isVisible()).toBe(true)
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

  it('Git wechselt den Inhalt rechts, ohne das dortige Terminal zu schließen', async () => {
    const { wrapper, api } = await view()
    api.gitBar.workingState.mockResolvedValue({ ok: false, reason: 'no-repo' })
    api.gitBar.stashes.mockResolvedValue({ ok: true, stashes: [] })
    api.gitBar.branches.mockResolvedValue({ ok: true, local: [], remote: [], defaultRemote: null })
    api.gitBar.history.mockResolvedValue({ ok: true, line: [], more: false })
    useEnvironmentStore().environment = environment
    const sidebar = useRightSidebarStore()
    const shells = useShellsStore()
    const id = shells.create()
    sidebar.showShell(id)
    await nextTick()
    const panel = wrapper.get('#environment-right-sidebar')
    const stage = panel.get('.sidebar-terminal').element
    const git = useGitBarStore()
    git.toggle()
    await nextTick()
    expect(panel.find('.git-bar').exists()).toBe(true)
    expect(sidebar.shellId).toBe(id)
    expect(shells.byId(id)?.state).toBe('open')
    git.close()
    await nextTick()
    expect(panel.find('.git-bar').exists()).toBe(false)
    expect(panel.get('.sidebar-terminal').element).toBe(stage)
    expect(sidebar.shellId).toBe(id)
    expect(useDrawerStore().rightExpanded).toBe(true)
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
    expect(useViewTabsStore().paneOfTerminal(review.id)).toBeDefined()
    expect(terminals.openIds).toBe(open)
  })
})

it('Workspace im Ribbon stellt dieselbe Anordnung wieder her (app-rahmen/65, 92)', async () => {
  const { wrapper } = await view(true)
  const main = useViewStore()
  const mainTabs = useViewTabsStore()
  const mainOpen = useViewOpenStore()
  const mainPanes = useViewPanesStore()
  await mainTabs.showWorkspace()
  await mainOpen.open({ kind: 'file', path: 'a.md' })
  await mainOpen.open({ kind: 'file', path: 'b.md' })
  await flushPromises()
  const workspace = main.arrangement
  const pane = wrapper.get(`[data-pane="${main.activePane}"]`).element
  mainPanes.toggleMaximized()
  await mainOpen.showAlone({ kind: 'file', path: 'c.md' })
  await flushPromises()
  expect(mainPanes.maximized).toBeUndefined()
  // Der Workspace-Tab bleibt hinter dem losen Tab montiert (Entscheidung 20).
  expect(mainTabs.frontTab?.kind).toBe('loose')
  expect(pane.isConnected).toBe(true)
  expect(pane.closest('[inert]')).not.toBeNull()
  const row = wrapper.get('#ribbon-workspace')
  // Der Workspace trägt seit dem Zusammenlegen die Sessions, die dich brauchen, im Namen.
  expect(row.attributes('aria-label')).toMatch(/^Workspace(, |$)/)
  // Ohne gemerkten Bereich ist Workspace schon gewählt: Ein anderer Bereich zuerst, sonst klappte der Klick die Leiste ein.
  await wrapper.get('#ribbon-explorer').trigger('click')
  await flushPromises()
  await row.trigger('click')
  await flushPromises()
  expect(main.view.kind).toBe('open')
  expect(main.arrangement).toBe(workspace)
  expect(wrapper.get(`[data-pane="${main.activePane}"]`).element).toBe(pane)
  expect(row.attributes('aria-current')).toBe('true')
})

it('öffnet den Workspace-Umschalter aus einem Feld vor dessen Tastaturbehandlung', async () => {
  const { wrapper } = await view()
  await useViewStore().navigate({ type: 'workspace' })
  await flushPromises()

  // LayoutPane lädt EmptyPane beim ersten leeren Feld asynchron.
  await vi.dynamicImportSettled()
  const opener = wrapper.get<HTMLButtonElement>('button.choose-session').element
  const heading = wrapper.get('.empty-pane header').element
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
  // Erst den nachgeladenen Umschalter abwarten, dann Vue den Fokus setzen lassen.
  await vi.dynamicImportSettled()
  await flushPromises()
  const search = document.querySelector<HTMLInputElement>('.workspace-picker input[type="search"]')
  expect(search).not.toBeNull()
  expect(document.activeElement).toBe(search)
  search!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await flushPromises()
  expect(switcher.open).toBe(false)
  expect(document.activeElement).toBe(opener)
})

// Was die Suche mit dem Ziel tut (Platz füllen, verspätete Wahl verwerfen), prüft `AppSearch.files.test.ts` (suche/04);
// dass das Ziel mit dem Wechsel der Ansichtszuordnung veraltet, `view.retain-slots.node.test.ts`.
it('„Datei wählen“ im freien Platz einer Vorlage öffnet die Suche mit „Dateien“ und dem Platz als Ziel (app-rahmen/58)', async () => {
  const { wrapper } = await view()
  const main = useViewStore()
  await main.switchWorkspace({ ...single('p1'), durable: true })
  const pane = main.activePane!
  const chooser = await vi.waitFor(() => wrapper.get('button.choose-file'))
  await chooser.trigger('click')
  expect(useDialogsStore().open).toEqual({
    kind: 'app-search',
    tab: 'files',
    target: { pane, owner: main.restorations }
  })
})
