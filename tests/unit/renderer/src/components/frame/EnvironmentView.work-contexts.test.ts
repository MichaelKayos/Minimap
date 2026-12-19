import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { settingDefaults } from '@src/shared/settings'
import type { WorkContextSummary } from '@src/shared/work-contexts/model'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import AppRibbon from '@src/renderer/src/components/frame/AppRibbon.vue'
import { environment, viewFor } from './EnvironmentView.testutil'

// Liste und Editor haben eigene Tests; hier zählt, welche Ansicht der Hauptbereich zeigt.
vi.mock('@src/renderer/src/components/work-contexts/WorkContextPage.vue', () => ({
  __esModule: true,
  default: defineComponent({ setup: () => () => h('section', { class: 'work-context-stub' }, [h('h1', 'Stand')]) })
}))
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({ default: { render: () => null } }))

const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const b = '8e555951-9dc0-41e8-a0e4-6c3b2b4b6f22'
const summary = (id: string): WorkContextSummary => ({
  id,
  projectId: '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
  title: id,
  revision: 1,
  created: 1,
  updated: 1
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
const view = viewFor((wrapper) => (mounted = wrapper))
type Wrapper = Awaited<ReturnType<typeof view>>['wrapper']
async function click(wrapper: Wrapper, selector: string): Promise<void> {
  const button = wrapper.get<HTMLButtonElement>(selector)
  button.element.focus()
  await button.trigger('click')
  await flushPromises()
}
const area = () => useSidebarStore().areaOf(environment.path)

describe('EnvironmentView: Arbeitsstände in der Navigation (M15, Ticket 53)', () => {
  it('das Ribbon öffnet Bereich und Übersicht; Gehe zu führt aus jedem Bereich dorthin', async () => {
    const { wrapper, api } = await view()
    await click(wrapper, '#ribbon-workContexts')
    expect(area()).toBe('workContexts')
    expect(useViewStore().view).toEqual({ kind: 'workContext' })
    expect(wrapper.get('#ribbon-workContexts').attributes('aria-current')).toBe('true')
    expect(wrapper.find('.work-context-stub').exists()).toBe(true)

    await click(wrapper, '#ribbon-explorer')
    await useViewStore().navigate({ type: 'grid' })
    api.emit('app.commandRequested', 'go-workContexts')
    await flushPromises()
    expect(area()).toBe('workContexts')
    expect(useViewStore().view).toEqual({ kind: 'workContext' })
  })

  it('Zurück und Vor öffnen den Stand wieder, und der Bereich folgt', async () => {
    const { wrapper } = await view()
    const history = useViewHistoryStore()
    await click(wrapper, '#ribbon-workContexts')
    await useViewStore().navigate([{ type: 'park' }, { type: 'workContext', id: a }])
    await flushPromises()
    await click(wrapper, '#ribbon-inbox')
    expect(area()).toBe('inbox')
    await history.back()
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'workContext', id: a })
    expect(area()).toBe('workContexts')
    await history.forward()
    await flushPromises()
    expect(useViewStore().page).toBe('inbox')
  })

  it('D50: Zurück und Vor stellen nur einen Stand des Projekts dieses Fensters wieder her', async () => {
    const { wrapper } = await view()
    const history = useViewHistoryStore()
    await useViewStore().navigate({ type: 'workContext', id: a })
    await useViewStore().navigate({ type: 'workContext', id: b })
    await click(wrapper, '#ribbon-inbox')
    // Die Liste dieses Projekts kennt nur A, etwa weil B nicht (mehr) zu diesem Projekt gehört.
    const contexts = useWorkContextsStore()
    contexts.contexts = [summary(a)]
    contexts.loaded = true
    await history.back()
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'workContext', id: a })
  })

  it('schmal: nie zwei Schubladen über dem Editor, in jeder Reihenfolge', async () => {
    const { wrapper } = await view()
    const drawer = useDrawerStore()
    drawer.narrow = true
    await flushPromises()
    const both = () => drawer.visible && drawer.rightDrawerVisible
    await click(wrapper, '#ribbon-workContexts')
    expect(drawer.visible).toBe(true)
    expect(useViewStore().view).toEqual({ kind: 'workContext' })
    drawer.toggleRight()
    // Die linke Schublade liegt über dem Schalter (inert): Erst sie schließen, dann die rechte öffnen.
    expect(both()).toBe(false)
    drawer.close()
    drawer.toggleRight()
    expect(drawer.rightDrawerVisible).toBe(true)
    await click(wrapper, '#ribbon-workContexts')
    expect(drawer.visible).toBe(true)
    expect(drawer.rightDrawerVisible).toBe(false)
    drawer.revealRight()
    expect(drawer.visible).toBe(false)
    expect(drawer.rightDrawerVisible).toBe(true)
    // Breit mit offener rechter Spalte, dann wieder schmal: Keine Schublade öffnet sich von selbst (D53).
    drawer.closeRightDrawer()
    drawer.narrow = false
    drawer.toggleRight()
    expect(drawer.rightExpanded).toBe(true)
    drawer.narrow = true
    expect(drawer.visible).toBe(false)
    expect(drawer.rightDrawerVisible).toBe(false)
    await click(wrapper, '#ribbon-workContexts')
    expect(both()).toBe(false)
  })
})

describe('AppRibbon: Arbeitsstände in beiden Breiten und Sprachen (M15, Ticket 53)', () => {
  it.each([
    ['de', 'Arbeitsstände'],
    ['en', 'Work Contexts']
  ] as const)('%s: eingeklappt Symbol mit Namen, ausgeklappt mit Beschriftung', async (language, name) => {
    for (const ribbonExpanded of [false, true]) {
      const { wrapper } = mountWithApp(AppRibbon, {
        language,
        props: { environmentPath: environment.path, choose: () => Promise.resolve() },
        api: { settings: { all: () => Promise.resolve({ ...settingDefaults(), ribbonExpanded }) } }
      })
      useSettingsStore().follow()
      await flushPromises()
      const button = wrapper.get('#ribbon-workContexts')
      expect(button.attributes('aria-label')).toBe(name)
      expect(button.find('.label').exists()).toBe(ribbonExpanded)
      if (ribbonExpanded) expect(button.get('.label').text()).toBe(name)
      wrapper.unmount()
    }
  })
})
