import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { usePageFiltersStore } from '@src/renderer/src/stores/page-filters'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { targets } from '@src/shared/provider-settings'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'
import MainPages from '@src/renderer/src/components/frame/MainPages.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { settingDefaults } from '@src/shared/settings'
import { session } from '@tests/unit/builders'
import { environment, finished, live, loadInbox, review, stubs, viewFor } from './EnvironmentView.testutil'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

beforeAll(loadInbox)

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

  it('nimmt ein Anbieterkürzel erst nach der Belegung und öffnet das gewählte Ziel', async () => {
    const { wrapper } = await view()
    const action = () => press(wrapper.element, 'F7', { ctrlKey: true })
    expect(action().defaultPrevented).toBe(false)
    expect(useDialogsStore().open).toBeFalsy()
    useSettingsStore().set('providerActions', { 'provider-second': targets.chat })
    expect(action().defaultPrevented).toBe(true)
    expect(useDialogsStore().open).toMatchObject({ kind: 'new-session', preset: { target: targets.chat } })
  })

  it('ein Kürzel mit der Aktion „Anbieter“ öffnet die Seite Einstellungen mit Fokus auf dem Abschnitt (app-rahmen/76, 84)', async () => {
    const { wrapper } = await view()
    useSettingsStore().set('providerActions', { 'provider-first': 'settings' })
    expect(press(wrapper.element, 'F6', { ctrlKey: true }).defaultPrevented).toBe(true)
    await flushPromises()
    expect(useDialogsStore().open).toBeFalsy()
    expect(useViewStore().page).toBe('settings')
    const heading = wrapper.get('.settings-page[data-section="providers"] h1')
    expect(heading.text()).toBe('Anbieter / Vorgaben')
    expect(document.activeElement).toBe(heading.element)
  })

  // Welche Kachel jede Taste trifft, prüft `grid-navigation.node.test.ts`; hier je ein Zweig von `moveInRaster`.
  it('Pfeile führen von Kachel zu Kachel; mit Umschalt geschieht nichts, am Rand bleibt der Fokus', async () => {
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

    expect(step('ArrowRight', { shiftKey: true }).defaultPrevented).toBe(false)
    expect(focused()).toBe(0)
    expect(step('ArrowLeft').defaultPrevented).toBe(true)
    expect(focused()).toBe(0)
    expect(step('ArrowRight').defaultPrevented).toBe(true)
    expect(focused()).toBe(1)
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

  it('eine Kachel öffnet ihre Session im losen Tab und behält den Workspace-Tab (app-rahmen/92)', async () => {
    const { wrapper } = await view()
    const main = useViewStore()
    const mainTabs = useViewTabsStore()
    const mainOpen = useViewOpenStore()
    await mainTabs.showWorkspace()
    await mainOpen.open({ kind: 'file', path: 'a.md' })
    await main.navigate({ type: 'grid' })
    const workspace = main.arrangement
    await wrapper.findAll('.raster .open-session')[1]!.trigger('click')
    expect(mainTabs.frontTab?.kind).toBe('loose')
    expect(main.activeTerminal).toBe(finished.id)
    expect(main.arrangement).toBe(workspace)
  })

  it('ohne gemerkte Darstellungswahl Karten; merkt die Tabelle und behält die Kacheln beim Umschalten', async () => {
    const { wrapper, api } = await view()
    const stored = settingDefaults()
    Reflect.deleteProperty(stored, 'sessionsLayout')
    api.settings.all.mockResolvedValue(stored)
    useSettingsStore().follow()
    await flushPromises()
    expect(wrapper.find('.sessions-table').exists()).toBe(false)
    expect(wrapper.get('.view-switch button:first-child').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('.view-switch button:last-child').attributes('aria-pressed')).toBe('false')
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
  it('der Knopf klappt im breiten Fenster ein, „Ansicht → Seitenleiste“ wieder aus, und beides merkt es', async () => {
    const { wrapper, api } = await view()
    const drawer = useDrawerStore()
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')

    drawer.toggle()
    await flushPromises()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: true })
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
    expect(useSidebarStore().collapsed).toBe(true)

    api.emit('app.commandRequested', 'sidebar-toggle')
    await flushPromises()
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: false })
    expect(api.settings.set).toHaveBeenCalledTimes(2)
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')
  })

  it('übernimmt den gemerkten Stand beim Start und folgt einem anderen Fenster', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
    const { wrapper, api } = mountWithApp(EnvironmentView, {
      props: { environment },
      api: {
        settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarCollapsed: true }) },
        // Wie in `viewFor`: Ohne gemerkte Wahl schrieb die Karte „Neue Session“ einen TypeError auf stderr.
        newSession: { choices: () => Promise.resolve({ folder: '' }) }
      },
      pinia,
      stubs,
      attach: true
    })
    mounted = wrapper
    // Den Einstellungen folgt die App für das ganze Fenster (architecture/100).
    useSettingsStore(pinia).follow()
    await flushPromises()
    expect(wrapper.get('.environment').classes()).toContain('side-closed')
    api.emit('settings.changed', { key: 'sidebarCollapsed', value: false })
    await nextTick()
    expect(wrapper.get('.environment').classes()).not.toContain('side-closed')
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

  // Welche Tasten das Kürzel trifft, prüft `new-terminal-key.node.test.ts`.
  it('Strg+Umschalt+T und der Eintrag im Menü öffnen je genau eine Shell', async () => {
    const { api } = await view()
    const event = press({ key: 'T', ctrlKey: true, shiftKey: true })
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(useShellsStore().shells.map(({ id }) => id)).toEqual(['1'])
    expect(press({ key: 'T', ctrlKey: true, shiftKey: true, repeat: true }).defaultPrevented).toBe(false)
    expect(useShellsStore().shells).toHaveLength(1)
    api.emit('app.commandRequested', 'new-terminal')
    expect(useShellsStore().shells).toHaveLength(2)
  })
})

describe('EnvironmentView: Strg+F öffnet die Suche mit „Sessions“, „Alle Sessions“ und „Features“ über dem Baum', () => {
  const ctrlF = (target: EventTarget = window) => {
    const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
  }

  it('lässt Strg+F im fokussierten Agenten-Chat der Verlaufssuche', async () => {
    const { wrapper } = await view()
    const chat = document.createElement('section')
    chat.className = 'native-chat'
    wrapper.element.appendChild(chat)
    expect(ctrlF(chat).defaultPrevented).toBe(false)
    expect(useDialogsStore().open).toBeUndefined()
  })

  it('Strg+F öffnet die Suche mit „Sessions“ und klappt die Seitenleiste nicht auf (suche/07, Q13)', async () => {
    const { api } = await view()
    useSidebarStore().setCollapsed(true)
    await nextTick()
    api.settings.set.mockClear()
    const event = ctrlF()
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(useDialogsStore().open).toEqual({ kind: 'app-search', tab: 'sessions' })
    expect(api.settings.set).not.toHaveBeenCalledWith({ key: 'sidebarCollapsed', value: false })
  })

  // Welche Seite die Taste ihrem Filter lässt, prüft `pages.node.test.ts` (`pageFilterTakesKey`).
  it('lässt Strg+F dem Filter der Seite, solange er zu sehen ist; ohne Filter (Inbox nicht geladen) öffnet es die Suche', async () => {
    await view()
    const actions = useSidebarActions()
    actions.features()
    await flushPromises()
    const hide = usePageFiltersStore().show('features')
    expect(ctrlF().defaultPrevented).toBe(false)
    await flushPromises()
    expect(useDialogsStore().open).toBeUndefined()
    hide()
    await actions.overview('inbox')
    // Die Inbox lädt nach (defineAsyncComponent); so steht sie vor der Taste da.
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(useViewStore().page).toBe('inbox')
    ctrlF()
    await flushPromises()
    expect(useDialogsStore().open).toEqual({ kind: 'app-search', tab: 'sessions' })
  })

  it('mit dem Fokus in der Seitenleiste öffnet Strg+F die Suche mit „Sessions“, auch über einem Filter (Klickdummy)', async () => {
    const { wrapper } = await view()
    useSidebarActions().features()
    await flushPromises()
    const hide = usePageFiltersStore().show('features')
    const event = ctrlF(wrapper.get('#environment-explorer').element)
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(useDialogsStore().open).toEqual({ kind: 'app-search', tab: 'sessions' })
    hide()
  })

  it('das Plus neben „Features“ führt aus dem Raster in die Features und öffnet „Neues Feature“; „Alle Sessions“ führt zurück ins Raster', async () => {
    await view()
    const actions = useSidebarActions()
    expect(useViewStore().workflowView).toBeUndefined()
    actions.newFeature()
    await flushPromises()
    expect(useViewStore().workflowView).toBe('features')
    expect(useWorkflowDialogsStore().current?.kind === 'new-feature').toBe(true)
    await actions.allSessions()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
  })

  it('das Plus neben „Alle Sessions“ öffnet „Neue Session“ über dem Raster, nicht über den Features, auch aus dem Vollbild einer Datei darüber', async () => {
    const { wrapper } = await view()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => {})
    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    await useSidebarActions().newSessionDialog()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
    expect(openDialog).toHaveBeenCalledExactlyOnceWith()

    useWorkflowNavigationStore().showFeatures()
    void useViewStore().navigate({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    await flushPromises()
    await useSidebarActions().newSessionDialog()
    await flushPromises()
    expect(useViewStore().workflowView).toBeUndefined()
    expect(wrapper.find('workflow-view-stub').exists()).toBe(false)
    expect(openDialog).toHaveBeenCalledTimes(2)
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

  // Früher E2E (alter Fall 02-umgebung-und-sessions, Ende von Fall 02-b), nach unten gezogen mit testing/54.
  it('„Zurück zum Raster“ aus dem Archiv gibt den Fokus an „Archiv (…)“ zurück', async () => {
    const archived = session({ id: 'd', title: 'Abgelegt', status: 'free', location: 'nowhere', archived: true })
    const { wrapper } = await view([review, finished, live, archived])
    const archive = wrapper.findAll('button').find((button) => button.text().startsWith('Archiv ('))
    if (!archive) throw new Error('Kein Knopf „Archiv (…)“ im Raster.')
    archive.element.focus()
    await archive.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('.archive h1').element)
    // Der Knopf „Raster“ der Liste meldet `back` über MainPages; die Liste ist hier nachgebaut.
    wrapper.findComponent(MainPages).vm.$emit('back')
    await flushPromises()
    expect(document.activeElement).toBe(archive.element)
  })
})
