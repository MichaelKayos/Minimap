import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { flushPromises } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import type { Session } from '@src/shared/session'
import { settingDefaults } from '@src/shared/settings'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Der Explorer als Platzhalter mit seiner einen Methode, die die Seitenleiste ruft. */
const focusTree = vi.fn()
const FileExplorerStub = defineComponent({
  setup: (_props, { expose }) => expose({ focusTree }),
  template: '<div></div>'
})

/** Ohne Angabe Workspace mit dem Session-Baum; `sessions` ist der gemerkte Wert von früher. */
async function panel(area: RibbonArea | 'sessions' | 'worktrees' = 'workspace', attach = false) {
  const { wrapper } = mountWithApp(SidePanel, {
    attach,
    props: { environmentName: 'demo', environmentPath: '/projekte/demo' },
    api: {
      settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { '/projekte/demo': area } }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    stubs: { FileExplorer: FileExplorerStub, SidebarResizer: true }
  })
  mounted = wrapper
  // Den Einstellungen folgt die App für das ganze Fenster (architecture/100).
  useSettingsStore().follow()
  await flushPromises()
  return wrapper
}

const shown = (wrapper: Awaited<ReturnType<typeof panel>>) =>
  wrapper.findAll('.area-panel').filter((one) => (one.element as HTMLElement).style.display !== 'none')

describe('SidePanel: Inhalt des gewählten Ribbon-Bereichs (app-rahmen/65)', () => {
  it('ohne Umschalter; Workspace zeigt oben die Workspaces und darunter den Abschnitt Sessions mit dem Baum', async () => {
    const wrapper = await panel()
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
    expect(wrapper.find('nav.views').exists()).toBe(false)
    expect(shown(wrapper)).toHaveLength(1)
    const regions = shown(wrapper)[0]!.findAll('[role="region"]')
    expect(regions.map((one) => one.attributes('id'))).toEqual(['sidebar-panel-workspace', 'sidebar-panel-sessions'])
    expect(regions.map((one) => one.attributes('aria-labelledby'))).toEqual([
      'sidebar-heading-name-workspace',
      'sidebar-heading-name-sessions'
    ])
    expect(wrapper.get('#sidebar-heading-workspace').text()).toBe('Workspace')
    expect(wrapper.get('#sidebar-heading-sessions').text()).toBe('Sessions')
    expect(wrapper.find('#sidebar-panel-sessions .session-tree, #sidebar-panel-sessions [role="tree"]').exists()).toBe(
      true
    )
  })

  it('ein gemerktes „sessions“ von früher öffnet den Workspace mit dem Session-Baum', async () => {
    const wrapper = await panel('sessions')
    expect(useSidebarStore().areaOf('/projekte/demo')).toBe('workspace')
    expect(shown(wrapper)[0]!.find('#sidebar-panel-sessions').exists()).toBe(true)
  })

  it.each([
    ['explorer', 'Dateien'],
    ['workContexts', 'Arbeitsstände'],
    ['worktrees', 'Arbeitsstände'],
    [registeredArea('studio').id, 'Studio'],
    ['workspace', 'Workspace'],
    ['features', 'Feature Backlog'],
    ['inbox', 'Inbox'],
    ['workflows', 'Workflows'],
    [registeredArea('whiteboards').id, 'Whiteboards']
  ] as const)('ein gemerktes „%s“ öffnet %s', async (area, name) => {
    const wrapper = await panel(area)
    expect(shown(wrapper).map((one) => one.get('h2').text())).toEqual([name])
  })

  it('Dateien: der Fokus geht in den Baum des Explorers, etwa beim Öffnen der Schublade', async () => {
    const wrapper = await panel('explorer')
    focusTree.mockClear()
    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(focusTree).toHaveBeenCalledOnce()
  })

  it('Workspace: der Fokus geht in die Liste der Workspaces, mit „sessions“ (Strg+Umschalt+S) in den Session-Baum', async () => {
    const wrapper = await panel('workspace', true)
    useSessionsStore().sessions = [
      { id: 'a', title: 'Titel a', status: 'free', location: 'background', lastActivity: 0, archived: false } as Session
    ]
    // Ein Workspace-Tab steht als Zeile in der Liste (app-rahmen/93).
    await useViewTabsStore().newWorkspaceTab()
    await flushPromises()
    const vm = wrapper.vm as unknown as { focusCurrent(section?: 'sessions'): Promise<void> }
    await vm.focusCurrent()
    expect(wrapper.get('#sidebar-panel-workspace').element.contains(document.activeElement)).toBe(true)
    await vm.focusCurrent('sessions')
    await flushPromises()
    expect(wrapper.get('#sidebar-panel-sessions').element.contains(document.activeElement)).toBe(true)
  })

  it.each([
    'workContexts',
    registeredArea('studio').id,
    'workspace',
    'features',
    'inbox',
    registeredArea('whiteboards').id
  ] as const)('„%s“: der Fokus in den Bereich scheitert nicht, auch ohne Baum', async (area) => {
    const wrapper = await panel(area)
    await expect((wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()).resolves.toBeUndefined()
  })

  it('wechselt den Inhalt, wenn sich der gewählte Bereich ändert, etwa zu Studio', async () => {
    const wrapper = await panel()
    useSidebarStore().setArea('/projekte/demo', 'workContexts')
    await flushPromises()
    expect(shown(wrapper).map((one) => one.attributes('id'))).toEqual(['sidebar-panel-workContexts'])
  })

  it('ein gemerktes „worktrees“ öffnet Arbeitsstände mit aufgeklappter Gruppe Worktrees, nie eine leere Seite (M15, 74)', async () => {
    const wrapper = await panel('worktrees')
    expect(useSidebarStore().areaOf('/projekte/demo')).toBe('workContexts')
    const group = shown(wrapper)[0]!.get('#sidebar-panel-worktrees')
    expect(group.get('button[aria-expanded]').attributes('aria-expanded')).toBe('true')
    expect(group.findComponent({ name: 'WorktreeList' }).exists()).toBe(true)
    expect(wrapper.find('#ribbon-worktrees').exists()).toBe(false)
  })

  it('Worktrees unter Arbeitsstände: ein Eintrag meldet die Ansicht des Worktrees (worktree-management/09)', async () => {
    const wrapper = await panel('workContexts')
    wrapper.findComponent({ name: 'WorktreeList' }).vm.$emit('open-worktree', null)
    await flushPromises()
    // Die Seitenleiste führt es selbst aus (`use-sidebar-actions.ts`): die Ansicht des Hauptordners.
    expect(useViewStore().worktree).toEqual({ path: null })
  })
})

describe('SidePanel: `/` im Abschnitt Sessions des Workspace (suche/07, Q27)', () => {
  const slash = (target: Element) => {
    const event = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
  }

  it('öffnet die Suche mit „Sessions“ von jeder Stelle des Bereichs, etwa von „Alle zuklappen“', async () => {
    const wrapper = await panel()
    const event = slash(wrapper.get('#sidebar-panel-sessions .sidebar-heading [data-action="collapse"]').element)
    expect(event.defaultPrevented).toBe(true)
    expect(useDialogsStore().open).toEqual({ kind: 'app-search', tab: 'sessions' })
  })

  it('nicht beim Tippen in einem Feld', async () => {
    const wrapper = await panel()
    const field = document.createElement('input')
    wrapper.get('#sidebar-panel-sessions').element.append(field)
    expect(slash(field).defaultPrevented).toBe(false)
    expect(useDialogsStore().open).toBeUndefined()
  })
})

describe('SidePanel: `/` im Bereich Dateien (app-rahmen/63)', () => {
  const slash = (target: Element) => {
    const event = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
  }

  it('öffnet die Suche mit „Dateien“ von jeder Stelle des Bereichs', async () => {
    const wrapper = await panel('explorer')
    const event = slash(wrapper.get('#sidebar-panel-explorer').element)
    expect(event.defaultPrevented).toBe(true)
    expect(useDialogsStore().open).toEqual({ kind: 'app-search', tab: 'files' })
  })

  it('nicht beim Tippen in einem Feld', async () => {
    const wrapper = await panel('explorer')
    const field = document.createElement('input')
    wrapper.get('#sidebar-panel-explorer').element.append(field)
    expect(slash(field).defaultPrevented).toBe(false)
    expect(useDialogsStore().open).toBeUndefined()
  })
})

describe('SidePanel: „Alle zuklappen“ im Abschnitt Sessions (suche/07)', () => {
  it('steht in der Kopfzeile (app-rahmen/66) und klappt den Baum zu', async () => {
    const wrapper = await panel()
    useSessionsStore().sessions = [
      {
        id: 'a',
        title: 'Titel a',
        status: 'free',
        location: 'background',
        lastActivity: Date.now(),
        archived: false
      } as Session
    ]
    await flushPromises()
    const collapse = wrapper.get(
      '#sidebar-panel-sessions .sidebar-heading button.icon-button.square[data-action="collapse"]'
    )
    expect(collapse.attributes('aria-label')).toBe('Alle zuklappen')
    expect(collapse.attributes('title')).toBe('Alle zuklappen')
    expect(wrapper.findAll('#sidebar-panel-sessions [data-action="collapse"]')).toHaveLength(1)
    expect(wrapper.find('#sidebar-panel-sessions .tree-tools').exists()).toBe(false)

    const group = '#sidebar-panel-sessions [data-key="f:loose"]'
    expect(wrapper.get(group).attributes('aria-expanded')).toBe('true')
    await collapse.trigger('click')
    await flushPromises()
    expect(wrapper.get(group).attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('#sidebar-panel-sessions [data-key="s:a"]').exists()).toBe(false)
  })
})

describe('Filtermenü der Sessions schließt, wenn der Bereich verschwindet (app-rahmen/72)', () => {
  it('beim Wechsel des Bereichs, beim Einklappen und mit der geschlossenen Schublade', async () => {
    await panel('workspace')
    const filters = useSessionFilters()
    const sidebar = useSidebarStore()
    filters.menuOpen = true
    sidebar.setArea('/projekte/demo', 'explorer')
    await flushPromises()
    expect(filters.menuOpen).toBe(false)
    sidebar.setArea('/projekte/demo', 'workspace')
    await flushPromises()
    filters.menuOpen = true
    sidebar.setCollapsed(true)
    await flushPromises()
    expect(filters.menuOpen).toBe(false)
    sidebar.setCollapsed(false)
    const drawer = useDrawerStore()
    drawer.narrow = true
    drawer.show('toggle')
    await flushPromises()
    filters.menuOpen = true
    drawer.close()
    await flushPromises()
    expect(filters.menuOpen).toBe(false)
  })
})
