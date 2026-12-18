import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useGitBarStore } from '@src/renderer/src/stores/git-bar'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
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

  it('behält beim Öffnen des Handbuchs den Arbeitsbereich und sperrt seine Eingaben', async () => {
    const { wrapper } = await view()
    const previous = useViewStore().view
    await click(wrapper, '#ribbon-manual')
    expect(useViewStore().view).toBe(previous)
    for (const selector of ['.workspace', '#environment-explorer', '#environment-right-sidebar']) {
      expect(wrapper.get(selector).attributes('inert')).toBeDefined()
    }
    await click(wrapper, '#ribbon-settings')
    expect(wrapper.get('.workspace').attributes('inert')).toBeUndefined()
    expect(useViewStore().page).toBe('settings')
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
  it('öffnet die leere Seite mit Fokus auf der Überschrift; Zurück und Vor kennen sie', async () => {
    const { wrapper } = await view()
    await click(wrapper, '#ribbon-explorer')
    await click(wrapper, '#ribbon-settings')
    expect(useViewStore().page).toBe('settings')
    const heading = wrapper.get('.settings-page h1')
    expect(heading.text()).toBe('Einstellungen')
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

  it('„Gehe zu → Einstellungen“ öffnet die Seite mit Fokus auf der Überschrift (Entscheidung 27)', async () => {
    const { wrapper, api } = await view()
    api.emit('app.commandRequested', 'go-settings')
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
    expect(document.activeElement).toBe(wrapper.get('.settings-page h1').element)
  })

  it('ein Sprung zu einer Gruppe öffnet die Seite mit Fokus auf deren h2 statt des h1; der Verlauf kennt nur die Seite', async () => {
    const { wrapper } = await view()
    const actions = effectScope().run(() => useSidebarActions())!
    await actions.settings('documents')
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
    expect(document.activeElement).toBe(wrapper.get('#settings-documents-heading').element)
    await actions.settings('folder')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('#settings-folder-heading').element)
    await useViewHistoryStore().back()
    await flushPromises()
    expect(useViewStore().page).toBeUndefined()
  })
})

it('gibt den Fokus nach einem Mausklick auf Handbuch an die Arbeitsansicht zurück', async () => {
  const { wrapper } = await view()
  const origin = wrapper.get<HTMLElement>('.workspace h1').element
  origin.focus()
  expect(document.activeElement).toBe(origin)
  const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  wrapper.get('#ribbon-manual').element.dispatchEvent(down)
  expect(down.defaultPrevented).toBe(true)
  expect(document.activeElement).toBe(origin)
  await click(wrapper, '#ribbon-manual')
  origin.blur()
  await useViewHistoryStore().back()
  await flushPromises()
  expect(document.activeElement).toBe(origin)
})

it('lässt die verborgenen Seitenleisten im Handbuch auch per Kürzel geschlossen', async () => {
  const { wrapper, api } = await view()
  const drawer = useDrawerStore()
  drawer.narrow = true
  const git = vi.spyOn(useGitBarStore(), 'toggle')
  await click(wrapper, '#ribbon-manual')
  api.emit('app.commandRequested', 'sidebar-toggle')
  api.emit('app.commandRequested', 'git-bar-toggle')
  await flushPromises()
  expect(drawer.open).toBe(false)
  expect(git).not.toHaveBeenCalled()
})
