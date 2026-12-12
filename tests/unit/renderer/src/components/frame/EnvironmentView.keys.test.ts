import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { settingDefaults } from '@src/shared/settings'
import { environment, finished, searchSessions, stubs, viewFor } from './EnvironmentView.testutil'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
const view = viewFor((wrapper) => (mounted = wrapper))

describe('EnvironmentView: Tastatur im Raster (sessions/40)', () => {
  const press = (target: Element, key: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event
  }

  it('Pfeile, Pos1 und Ende führen von Kachel zu Kachel; mit Umschalt geschieht nichts', async () => {
    const { wrapper } = await view()
    const targets = () => [
      ...(wrapper.element as HTMLElement).querySelectorAll<HTMLElement>(
        '.new-session, .raster > article:not(.filtered-out) .open-session'
      )
    ]
    expect(targets()).toHaveLength(4)
    targets()[0]!.focus()
    const step = (key: string, init?: KeyboardEventInit) => press(document.activeElement!, key, init)
    const focused = () => targets().indexOf(document.activeElement as HTMLElement)

    expect(step('ArrowRight').defaultPrevented).toBe(true)
    expect(focused()).toBe(1)
    step('ArrowRight')
    expect(focused()).toBe(2)
    step('ArrowLeft')
    expect(focused()).toBe(1)
    step('End')
    expect(focused()).toBe(3)
    step('Home')
    expect(focused()).toBe(0)
    expect(step('ArrowRight', { shiftKey: true }).defaultPrevented).toBe(false)
    expect(focused()).toBe(0)
    expect(step('ArrowLeft').defaultPrevented).toBe(true)
    expect(focused()).toBe(0)
  })

  it('überspringt ausgeblendete Kacheln', async () => {
    const { wrapper } = await view()
    const free = wrapper
      .get('ul[aria-label="Sessions je Status"]')
      .findAll('button')
      .find((b) => b.text().includes('frei'))!
    await free.trigger('click')
    wrapper.get<HTMLElement>('.new-session').element.focus()
    press(document.activeElement!, 'ArrowRight')
    expect(document.activeElement?.textContent).toBe('Fertig')
    press(document.activeElement!, 'End')
    expect(document.activeElement?.textContent).toBe('Live')
  })

  it('eine Kachel öffnet ihre Session in der Detailansicht und behält den Workspace', async () => {
    const { wrapper } = await view()
    const main = useViewStore()
    await main.open({ kind: 'file', path: 'a.md' })
    await main.park()
    const workspace = main.parked
    await wrapper.findAll('.raster .open-session')[1]!.trigger('click')
    expect(main.view.kind).toBe('detail')
    expect(main.activeTerminal).toBe(finished.id)
    expect(main.arrangement).toBe(workspace)
  })

  it('markiert Karten, wenn die gelesenen Einstellungen keine Darstellungswahl enthalten', async () => {
    const { wrapper, api } = await view()
    const stored = settingDefaults()
    Reflect.deleteProperty(stored, 'sessionsLayout')
    api.settings.all.mockResolvedValue(stored)
    useSettingsStore().follow()
    await flushPromises()
    expect(wrapper.find('.sessions-table').exists()).toBe(false)
    expect(wrapper.get('.view-switch button:first-child').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('.view-switch button:last-child').attributes('aria-pressed')).toBe('false')
  })

  it('merkt die Tabelle und behält die Kacheln beim Umschalten', async () => {
    const { wrapper, api } = await view()
    useSettingsStore().follow()
    const card = wrapper.findAll<HTMLElement>('.raster .open-session')[0]!.element
    await wrapper.get('.view-switch button:last-child').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sessionsLayout', value: 'table' })
    expect(wrapper.get('.sessions-table tbody tr:first-child th').text()).toContain('Review')
    expect(wrapper.findAll('.raster .open-session')[0]!.element).toBe(card)
    await wrapper.get('.view-switch button:first-child').trigger('click')
    expect(wrapper.find('.sessions-table').exists()).toBe(false)
    expect(wrapper.findAll('.raster .open-session')[0]!.element).toBe(card)
    card.focus()
    api.emit('settings.changed', { key: 'sessionsLayout', value: 'table' })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('.view-switch button:last-child').element)
  })
})

describe('EnvironmentView: Seitenleiste ein- und ausklappen (app-rahmen/31)', () => {
  it('der Knopf klappt im breiten Fenster ein und aus und merkt es', async () => {
    const { wrapper, api } = await view()
    const drawer = useDrawerStore()
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')

    drawer.toggle()
    await flushPromises()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: true })
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
    expect(useSidebarStore().collapsed).toBe(true)

    drawer.toggle()
    await flushPromises()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: false })
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')
  })

  it('übernimmt den gemerkten Stand beim Start und folgt einem anderen Fenster', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
    const { wrapper, api } = mountWithApp(EnvironmentView, {
      props: { environment },
      api: { settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarCollapsed: true }) } },
      pinia,
      stubs,
      attach: true
    })
    mounted = wrapper
    // Den Einstellungen folgt die App für das ganze Fenster (technik/179).
    useSettingsStore(pinia).follow()
    await flushPromises()
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
    api.emit('settings.changed', { key: 'sidebarCollapsed', value: false })
    await nextTick()
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')
  })

  it('„Ansicht → Seitenleiste“ tut dasselbe wie der Knopf', async () => {
    const { wrapper, api } = await view()
    api.emit('app.commandRequested', 'sidebar-toggle')
    await flushPromises()
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'sidebarCollapsed', value: true })
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
  })

  it('beim Einklappen geht der Fokus aus der Seitenleiste auf den Knopf', async () => {
    const { wrapper } = await view()
    const drawer = useDrawerStore()
    const button = document.createElement('button')
    document.body.append(button)
    drawer.handleFocus(() => button.focus())
    const explorer = wrapper.get('#environment-explorer').element as HTMLElement
    explorer.focus()
    expect(document.activeElement).toBe(explorer)

    drawer.toggle()
    await flushPromises()
    expect(document.activeElement).toBe(button)
    button.remove()
  })

  it('ein Kürzel für einen Reiter klappt die eingeklappte Seitenleiste wieder auf', async () => {
    const { wrapper, api } = await view()
    useSidebarStore().setCollapsed(true)
    await nextTick()
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
    api.emit('app.commandRequested', 'go-sessions')
    await flushPromises()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: false })
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')
  })
})

describe('EnvironmentView: „Neues Terminal“ per Kürzel und Menü (terminal/46)', () => {
  const press = (init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    window.dispatchEvent(event)
    return event
  }

  it('Strg+Umschalt+T öffnet genau eine Shell', async () => {
    await view()
    const event = press({ key: 'T', ctrlKey: true, shiftKey: true })
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(useShellsStore().shells.map(({ id }) => id)).toEqual(['1'])
    press({ key: 'Dead', code: 'Backquote', ctrlKey: true, shiftKey: true })
    press({ key: 't', ctrlKey: true })
    press({ key: 'T', ctrlKey: true, shiftKey: true, repeat: true })
    expect(useShellsStore().shells).toHaveLength(1)
  })

  it('der Eintrag im Menü öffnet eine Shell', async () => {
    const { api } = await view()
    api.emit('app.commandRequested', 'new-terminal')
    expect(useShellsStore().shells).toHaveLength(1)
  })
})

describe('EnvironmentView: Strg+F sucht Sessions, „Alle Sessions“ und „Features“ über dem Baum', () => {
  const ctrlF = (target: EventTarget = window) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }))

  it('Strg+F klappt die Seitenleiste auf und setzt den Fokus in die Session-Suche', async () => {
    searchSessions.mockClear()
    const { api } = await view()
    useSidebarStore().setCollapsed(true)
    await nextTick()
    const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true })
    window.dispatchEvent(event)
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: false })
    expect(searchSessions).toHaveBeenCalledOnce()
  })

  it('lässt Strg+F in der Feature-Übersicht deren Suche, außer der Fokus steht in der Seitenleiste', async () => {
    searchSessions.mockClear()
    const { wrapper } = await view()
    useWorkflowNavigationStore().showFeatures()
    await nextTick()
    ctrlF()
    await flushPromises()
    expect(searchSessions).not.toHaveBeenCalled()
    ctrlF(wrapper.get('#environment-explorer').element)
    await flushPromises()
    expect(searchSessions).toHaveBeenCalledOnce()
  })

  it('„Alle Sessions“ führt aus den Features ins Raster, „Features“ in die Übersicht', async () => {
    await view()
    const actions = useSidebarActions()
    actions.features()
    await flushPromises()
    expect(useViewStore().workflowView).toBe('features')
    await actions.allSessions()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
  })

  it('das Plus neben „Features“ führt aus dem Raster in die Features und öffnet „Neues Feature“', async () => {
    await view()
    expect(useViewStore().workflowView).toBeUndefined()
    useSidebarActions().newFeature()
    await flushPromises()
    expect(useViewStore().workflowView).toBe('features')
    expect(useWorkflowDialogsStore().current?.kind === 'new-feature').toBe(true)
  })

  it('das Plus neben „Alle Sessions“ öffnet „Neue Session“ über dem Raster, nicht über den Features', async () => {
    await view()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => {})
    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    await useSidebarActions().newSessionDialog()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
    expect(openDialog).toHaveBeenCalledExactlyOnceWith()
  })

  it('auch aus dem Vollbild einer Datei, die über den Features offen ist', async () => {
    const { wrapper } = await view()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => {})
    useWorkflowNavigationStore().showFeatures()
    void useViewStore().navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    await flushPromises()
    await useSidebarActions().newSessionDialog()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
    expect(wrapper.find('workflow-view-stub').exists()).toBe(false)
    expect(openDialog).toHaveBeenCalledOnce()
  })
})

describe('EnvironmentView: Listen statt des Rasters', () => {
  it('die gezeigte Liste bekommt mit ihrer Überschrift den Fokus, auch per Zurück und Vor', async () => {
    const { wrapper } = await view()
    void useViewStore().navigate({ type: 'page', kind: 'archive' })
    await flushPromises()
    const heading = wrapper.get<HTMLHeadingElement>('.archive h1').element
    expect(document.activeElement).toBe(heading)
    expect(heading.tabIndex).toBe(-1)
    // Im Vollbild bleibt der Fokus, wo er ist.
    heading.blur()
    void useViewStore().navigate({ type: 'grid' })
    await flushPromises()
    void useViewStore().navigate({ type: 'page', kind: 'archive' })
    void useViewStore().navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    await flushPromises()
    expect(document.activeElement).not.toBe(heading)
  })
})
