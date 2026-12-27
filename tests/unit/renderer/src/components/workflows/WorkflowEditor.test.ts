import { afterEach, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { m } from '@src/renderer/src/composables/use-i18n'
import { libraryTemplates } from '@src/renderer/src/workflows/library'
import WorkflowEditor from '@src/renderer/src/components/workflows/WorkflowEditor.vue'

const flow = await vi.hoisted(async () => (await import('../canvas/xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('../canvas/xyflow-stub.testutil')).xyflowModule(flow))
let mounted: { unmount: () => void } | undefined
afterEach(() => {
  mounted?.unmount()
  flow.selectedNodes.value = []
  vi.useRealTimers()
})
function open() {
  const definition = libraryTemplates(m().workflows.library)[0]!
  const { wrapper } = mountWithApp(WorkflowEditor, { props: { definition, active: true, editable: true } })
  mounted = wrapper
  const click = async (selector: string) => {
    await wrapper.get(selector).trigger('click')
    await flushPromises()
  }
  return { wrapper, click }
}

it('erhält Auswahl und Ausschnitt und führt die Überarbeitung ohne Modelländerung aus', async () => {
  const { wrapper, click } = open()
  const pane = wrapper.get('.vue-flow').element
  flow.selectedNodes.value = [{ id: 'task-0' }]
  flow.viewport.value = { x: 100, y: 120, zoom: 1.75 }
  await click('[data-mode=simulate]')
  expect(wrapper.findAll('option').some((o) => o.text() === 'Unterbrechung')).toBe(true)
  await click('[data-sim=step]')
  expect(wrapper.get('[data-pending]').text()).toContain('Ziel abstimmen')
  await click('[data-sim=revise]')
  expect(wrapper.get('[data-sim=revision]').text()).toContain('1')
  await click('[data-mode=design]')
  expect(wrapper.get('.vue-flow').element).toBe(pane)
  expect(flow.viewport.value.zoom).toBe(1.75)
  expect(flow.selectedNodes.value).toEqual([{ id: 'task-0' }])
  expect(wrapper.emitted('change')).toBeUndefined()
})

it('beachtet Geschwindigkeit und Haltepunkte, pausiert und räumt den Zeitgeber auf', async () => {
  vi.useFakeTimers()
  const { wrapper, click } = open()
  flow.selectedNodes.value = [{ id: 'task-1' }]
  await click('[data-mode=simulate]')
  await click('[data-sim=breakpoint]')
  await wrapper.get('[aria-label="Tempo"]').setValue('2')
  const play = () =>
    wrapper
      .findAll('button')
      .find((b) => b.text() === 'Fortsetzen')!
      .trigger('click')
  await play()
  await vi.advanceTimersByTimeAsync(499)
  expect(wrapper.get('[data-pending]').text()).toContain('Anforderungen')
  await vi.advanceTimersByTimeAsync(1)
  expect(wrapper.text()).toContain('Am Haltepunkt')
  await vi.advanceTimersByTimeAsync(1500)
  expect(wrapper.get('[data-pending]').text()).toContain('Ziel abstimmen')
  await click('[data-sim=step]')
  await play()
  await wrapper
    .findAll('button')
    .find((b) => b.text() === 'Pause')!
    .trigger('click')
  expect(wrapper.text()).toContain('Pausiert')
  await click('[data-mode=design]')
  expect(vi.getTimerCount()).toBe(0)
})

it('zeigt den Parallelfall am Review-Beispiel und kehrt zum Original zurück', async () => {
  const { wrapper, click } = open()
  await click('[data-mode=simulate]')
  await wrapper.get('[name=scenario]').setValue('parallel')
  await click('[data-sim=step]')
  expect(wrapper.findAll('[data-pending]')).toHaveLength(2)
  await click('[data-mode=design]')
  expect(wrapper.findAll('.vue-flow')).toHaveLength(1)
  expect(wrapper.emitted('change')).toBeUndefined()
})
