import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h } from 'vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import SettingsNavigation from '@src/renderer/src/components/settings/SettingsNavigation.vue'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { environment, loadInbox, viewFor } from './EnvironmentView.testutil'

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

/** Die Seitenleiste nur mit der echten Gliederung der Einstellungen: Wer gewinnt den Fokus, Seite oder Filter? */
const OutlineSidePanel = defineComponent({
  setup(_props, { expose }) {
    expose({ show: () => Promise.resolve(), focusCurrent: () => Promise.resolve(), reveal: () => {} })
    return () => h('div', { id: 'sidebar-panel-settings' }, [h(SettingsNavigation)])
  }
})
const viewWithOutline = viewFor((wrapper) => (mounted = wrapper), { SidePanel: OutlineSidePanel })

type Wrapper = Awaited<ReturnType<typeof view>>['wrapper']
const closed = (wrapper: Wrapper) => wrapper.get('.environment').classes().includes('side-closed')
async function click(wrapper: Wrapper, selector: string): Promise<void> {
  await wrapper.get(selector).trigger('click')
  await flushPromises()
}

describe('EnvironmentView: Ribbon als Hauptnavigation (app-rahmen/65)', () => {
  it('steht links von der Seitenleiste in einer eigenen Spalte', async () => {
    const { wrapper } = await view()
    const children = [...wrapper.get('.environment').element.children].map((child) => child.tagName)
    expect(children.slice(0, 2)).toEqual(['NAV', 'ASIDE'])
  })

  it('ein anderer Bereich zeigt seine Übersicht und klappt die eingeklappte Seitenleiste aus', async () => {
    const { wrapper } = await view()
    useSidebarStore().setCollapsed(true)
    await flushPromises()
    expect(closed(wrapper)).toBe(true)
    // Das Ribbon bleibt bei eingeklappter Seitenleiste.
    expect(wrapper.get('nav.ribbon').isVisible()).toBe(true)
    await click(wrapper, '#ribbon-features')
    expect(useViewStore().workflowView).toBe('features')
    expect(useSidebarStore().areaOf(environment.path)).toBe('features')
    expect(closed(wrapper)).toBe(false)
  })

  it('der gewählte Bereich klappt die Seitenleiste ein und wieder aus, gemerkt in sidebarCollapsed', async () => {
    const { wrapper, api } = await view()
    // Ohne gemerkten Bereich ist Workspace gewählt: erst ein anderer, dann der Workspace mit dem Session-Baum.
    await click(wrapper, '#ribbon-features')
    await click(wrapper, '#ribbon-workspace')
    expect(useSidebarStore().areaOf(environment.path)).toBe('workspace')
    expect(closed(wrapper)).toBe(false)
    await click(wrapper, '#ribbon-workspace')
    expect(closed(wrapper)).toBe(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: true })
    await click(wrapper, '#ribbon-workspace')
    expect(closed(wrapper)).toBe(false)
  })

  it('Dateien hat keine Übersicht: der Hauptbereich bleibt beim Raster', async () => {
    const { wrapper } = await view()
    await click(wrapper, '#ribbon-inbox')
    expect(useViewStore().page).toBe('inbox')
    await click(wrapper, '#ribbon-explorer')
    expect(useViewStore().page).toBe('inbox')
    expect(useSidebarStore().areaOf(environment.path)).toBe('explorer')
  })
})

describe('EnvironmentView: Seite „Einstellungen“ (app-rahmen/65, Entscheidung 15)', () => {
  it('öffnet die Seite beim gezeigten Abschnitt mit Fokus auf der Überschrift; Zurück und Vor kennen sie', async () => {
    const { wrapper } = await view()
    await click(wrapper, '#ribbon-explorer')
    await click(wrapper, '#ribbon-settings')
    expect(useViewStore().page).toBe('settings')
    const heading = wrapper.get('.settings-page h1')
    expect(heading.text()).toBe('Allgemein')
    expect(document.activeElement).toBe(heading.element)
    expect(wrapper.get('#ribbon-settings').attributes('aria-current')).toBe('page')
    // Der gewählte Bereich bleibt gewählt; die Seitenleiste zeigt die Gliederung (app-rahmen/75).
    expect(wrapper.get('#ribbon-explorer').attributes('aria-current')).toBe('true')
    expect(closed(wrapper)).toBe(false)

    const history = useViewHistoryStore()
    await history.back()
    await flushPromises()
    expect(useViewStore().page).toBeUndefined()
    expect(wrapper.get('#ribbon-settings').attributes('aria-current')).toBeUndefined()
    await history.forward()
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
  })
})

describe('EnvironmentView: Ribbon auf der Seite Einstellungen (app-rahmen/75, Entscheidung 28)', () => {
  it('ein Klick auf den gewählten Bereich verlässt die Seite und zeigt ihn, ohne die Seitenleiste einzuklappen', async () => {
    const { wrapper } = await view()
    // Ohne gemerkten Bereich ist Workspace gewählt; seine Übersicht ist die Anordnung.
    await click(wrapper, '#ribbon-settings')
    expect(useViewStore().page).toBe('settings')
    await click(wrapper, '#ribbon-workspace')
    expect(useViewStore().page).toBeUndefined()
    expect(useViewStore().view.kind).toBe('open')
    expect(closed(wrapper)).toBe(false)
    expect(wrapper.get('#ribbon-workspace').attributes('aria-current')).toBe('true')
  })

  it('ein Bereich ohne Übersicht verlässt die Seite ebenso; der Hauptbereich geht ins Raster', async () => {
    const { wrapper } = await view()
    await click(wrapper, '#ribbon-settings')
    await click(wrapper, '#ribbon-explorer')
    expect(useViewStore().page).toBeUndefined()
    expect(useSidebarStore().areaOf(environment.path)).toBe('explorer')
    expect(closed(wrapper)).toBe(false)
  })

  it('„Gehe zu → Einstellungen“ (Strg+,) öffnet die Seite mit Fokus im Filter der Gliederung (app-rahmen/84)', async () => {
    const { wrapper, api } = await viewWithOutline()
    api.emit('app.commandRequested', 'go-settings')
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
    expect(document.activeElement).toBe(wrapper.get('#sidebar-panel-settings input.settings-filter').element)
    expect(wrapper.find('.settings-page input.settings-filter').exists()).toBe(false)
  })

  it('Strg+, mit eingeklappter Seitenleiste: Fokus im Filter oben auf der Seite, auch wenn sie schon steht', async () => {
    const { wrapper, api } = await view()
    useSidebarStore().setCollapsed(true)
    await click(wrapper, '#ribbon-settings')
    expect(document.activeElement).toBe(wrapper.get('.settings-page h1').element)
    api.emit('app.commandRequested', 'go-settings')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('.settings-page input.settings-filter').element)
  })

  it('ein Sprung zu einem Abschnitt zeigt ihn mit Fokus auf seinem Titel; alte Gruppen-IDs gelten, der Verlauf kennt nur die Seite', async () => {
    const { wrapper } = await view()
    const actions = effectScope().run(() => useSidebarActions())!
    await actions.settings('documents')
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
    expect(wrapper.get('.settings-page h1').text()).toBe('Dokumente')
    expect(document.activeElement).toBe(wrapper.get('.settings-page h1').element)
    await actions.settings('folder')
    await flushPromises()
    expect(wrapper.get('.settings-page h1').text()).toBe('Autopilot')
    expect(document.activeElement).toBe(wrapper.get('.settings-page h1').element)
    await useViewHistoryStore().back()
    await flushPromises()
    expect(useViewStore().page).toBeUndefined()
  })
})
