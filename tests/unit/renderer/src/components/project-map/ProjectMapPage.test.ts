import { flushPromises } from '@vue/test-utils'
import { expect, it, vi, onTestFinished } from 'vitest'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import ProjectMapPage from '@src/renderer/src/components/project-map/ProjectMapPage.vue'
import ProjectMap from '@src/renderer/src/components/project-map/ProjectMap.vue'
import ProjectMapPanel from '@src/renderer/src/components/project-map/ProjectMapPanel.vue'
import { useProjectMapStore } from '@src/renderer/src/stores/project-map'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { projectMap } from '@src/shared/contract/project-map'
import { studio } from '@src/shared/contract/studio'
import { emptyModel } from '@src/shared/studio/product-model'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useMapPreferences, useProjectMapNavigation } from '@src/renderer/src/stores/project-map-navigation'
import type { MapData } from '@src/shared/project-map'
import { featureInfo } from '@src/shared/workflow/markdown'

function sample(): MapData {
  const spec = featureInfo('design-studio', '---\nstudio: "studio:assignTarget"\n---\n# Design Studio')
  return {
    folded: {},
    nodes: [
      {
        id: 'feature:design-studio',
        stage: 'feature',
        path: 'design-studio',
        ideas: [],
        title: spec.title,
        studio: spec.studio
      },
      { id: 'feature:other', stage: 'feature', path: 'other', ideas: [], title: 'Andere', studio: 'missing:link' }
    ]
  }
}
async function setup() {
  const api = createFakeApi()
  const calls = vi.fn(() => JSON.stringify({ model: emptyModel(), active: null, expected: null }))
  api.answer(projectMap.show, () => sample())
  api.answer(projectMap.hide, () => undefined)
  api.answer(studio.model, calls)
  const { wrapper } = mountWithApp(ProjectMapPage, { api, props: {} })
  onTestFinished(() => wrapper.unmount())
  const env = useEnvironmentStore()
  env.environment = { path: '/a', name: 'A' }
  await flushPromises()
  return { wrapper, api, calls, env }
}

it('öffnet dieselbe Studio-Definition ohne Schreibbefehl und kehrt zum gewählten Feature zurück', async () => {
  const { wrapper, calls } = await setup()
  await wrapper.get('[data-id="feature:design-studio"]').trigger('click')
  await wrapper.get('.map-details .button:not(.primary)').trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(wrapper.get('[data-entry]').attributes('data-entry')).toBe('studio:assignTarget')
  expect(calls).toHaveBeenCalledTimes(1)
  expect(calls).toHaveBeenCalledWith({ environment: '/a', command: JSON.stringify({ action: 'load' }) })
  await wrapper.get('.product .heading button').trigger('click')
  await flushPromises()
  expect(wrapper.get('[data-id="feature:design-studio"]').attributes('aria-pressed')).toBe('true')
  expect(calls).toHaveBeenCalledTimes(1)
})

it('erfindet bei einer unbekannten Kennung keine Standardregel und trennt die Auswahl beim Projektwechsel', async () => {
  const { wrapper, env } = await setup()
  await wrapper.get('[data-id="feature:other"]').trigger('click')
  await wrapper.get('.map-details .button:not(.primary)').trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(wrapper.find('[data-entry]').exists()).toBe(false)
  expect(wrapper.get('.library').text()).toContain('Modul fehlt')
  env.environment = { path: '/b', name: 'B' }
  await flushPromises()
  expect(wrapper.find('.product').exists()).toBe(false)
  expect(wrapper.find('.map-details').exists()).toBe(false)
})

it('öffnet die Ziele über die vorhandenen Wege und lässt eine fehlende Zuordnung beim Aktualisieren stehen', async () => {
  const { wrapper, calls, api } = await setup()
  const component = wrapper.getComponent(ProjectMap)
  const open = vi.spyOn(useWorkflowNavigationStore(), 'showBoard').mockImplementation(() => {})
  await wrapper.get('[data-id="feature:design-studio"]').trigger('click')
  await wrapper.get('.map-details .primary').trigger('click')
  expect(open).toHaveBeenCalledWith('design-studio')
  component.vm.$emit('studio', { stage: 'feature', id: 'no', title: 'Ohne', ideas: [] })
  api.emit('projectMap.snapshot', sample())
  await flushPromises()
  expect(wrapper.get('.map-details').text()).toContain('noch keine Funktion')
  expect(calls).not.toHaveBeenCalled()
  component.vm.$emit('open', {
    stage: 'session',
    id: 'absent',
    title: 'Alt',
    path: 'x',
    ticket: '',
    provider: 'codex',
    status: 'free'
  })
  await flushPromises()
  expect(wrapper.get('.map-details').text()).toContain('nicht mehr verfügbar')
  const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
  const requests = vi.spyOn(usePullRequestsStore(), 'open')
  component.vm.$emit('open', {
    stage: 'pr',
    id: 'pr:p',
    title: 'PR',
    path: 'p',
    worktree: 'w',
    number: 3,
    state: 'open',
    asOf: '',
    stale: true
  })
  await flushPromises()
  expect(navigate).toHaveBeenCalledWith([{ type: 'park' }, { type: 'page', kind: 'pullRequests' }])
  expect(requests).toHaveBeenCalledWith('p')
})

it('verwendet die Auswahl aus der Seitenleiste nur im passenden Projekt', async () => {
  const { wrapper } = await setup()
  const navigation = useProjectMapNavigation()
  navigation.select('/b', 'feature:other')
  await flushPromises()
  expect(wrapper.find('.map-details').exists()).toBe(false)
  navigation.select('/a', 'feature:design-studio')
  await flushPromises()
  expect(wrapper.get('[data-id="feature:design-studio"]').attributes('aria-pressed')).toBe('true')
  expect(navigation.target).toBeUndefined()
})

it('öffnet aus der Seitenleiste nur bei bestätigtem Wechsel und weiterhin passender Umgebung', async () => {
  const { wrapper } = mountWithApp(ProjectMapPanel, { props: { folder: '/a' } })
  onTestFinished(() => wrapper.unmount())
  const env = useEnvironmentStore()
  env.environment = { path: '/a', name: 'A' }
  useProjectMapStore().data = sample()
  const nav = useProjectMapNavigation()
  const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValueOnce(false).mockResolvedValue(true)
  await flushPromises()
  await wrapper.get('nav button').trigger('click')
  await flushPromises()
  expect(nav.target).toBeUndefined()
  await wrapper.get('nav button').trigger('click')
  await flushPromises()
  expect(navigate).toHaveBeenLastCalledWith([{ type: 'park' }, { type: 'page', kind: 'projectMap' }])
  expect(nav.take('/a')).toBe('feature:design-studio')
  navigate.mockImplementationOnce(async () => {
    env.environment = { name: 'B', path: '/b' }
    return true
  })
  await wrapper.get('nav button').trigger('click')
  await flushPromises()
  expect(nav.target).toBeUndefined()
  expect(wrapper.find('nav button').exists()).toBe(false)
})

it('merkt Liste, Übersicht und Zeitgrenze je Ordner und verwirft ungültige Werte', async () => {
  await setup()
  let folder = '/a'
  const state = useMapPreferences(() => folder)
  state.list.value = true
  state.overview.value = false
  state.days.value = 12
  state.days.value = -1
  expect(state.days.value).toBe(12)
  folder = '/b'
  const other = useMapPreferences(() => folder)
  expect([other.list.value, other.overview.value, other.days.value]).toEqual([false, true, 30])
  folder = '/a'
  const restored = useMapPreferences(() => folder)
  expect([restored.list.value, restored.overview.value, restored.days.value]).toEqual([true, false, 12])
})

it('kehrt beim Entfernen der Studio-Ansicht zur Karte zurück und lädt das Modell nicht neu', async () => {
  const { wrapper, calls } = await setup()
  await wrapper.get('[data-id="feature:design-studio"]').trigger('click')
  await wrapper.get('.map-details .button:not(.primary)').trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(wrapper.find('.product').exists()).toBe(true)
  const slots = usePluginSlotsStore()
  slots.parts = slots.parts.filter((part) => part.id !== 'design-studio')
  await flushPromises()
  expect(wrapper.find('.product').exists()).toBe(false)
  await wrapper.get('.map-details .button:not(.primary)').trigger('click')
  await flushPromises()
  expect(calls).toHaveBeenCalledOnce()
  expect(wrapper.find('.product').exists()).toBe(false)
})
