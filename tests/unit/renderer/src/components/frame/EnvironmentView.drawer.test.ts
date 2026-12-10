import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'

/** Was eigene Tests hat oder happy-dom nicht kann (xterm), bleibt außen vor; die Übersicht ist echt. */
const stubs = {
  SessionTile: true,
  TerminalPane: true,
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

async function view() {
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
    stubs,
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

  it('eine Session aus dem Baum: ohne Terminal im Feld geht der Fokus an den Knopf', async () => {
    const { terminals, drawer } = await narrowView()
    // Im Vollbild wechselt die gemeinsame Leiste; die Vorschau ist hier ein Stub ohne Ziel für den Fokus.
    void useViewStore().navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    await flushPromises()
    drawer.open = true
    const switchSession = vi.spyOn(terminals, 'switchSession').mockResolvedValue()
    const button = document.createElement('button')
    document.body.append(button)
    drawer.handleFocus(() => button.focus())
    useSidebarActions().open(review)
    await flushPromises()
    expect(switchSession).toHaveBeenCalledWith(review)
    expect(drawer.visible).toBe(false)
    expect(document.activeElement).toBe(button)
    button.remove()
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
})
