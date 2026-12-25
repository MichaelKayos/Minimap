// Die Rechte aufgerufener Workflows im Startdialog (workflows/64).
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import RunStartDialog from '@src/renderer/src/components/workflows/monitor/RunStartDialog.vue'
import { workflowRuns, type CalledWorkflow } from '@src/shared/contract/workflow-runs'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

function definition(id: string, name: string): WorkflowDefinition {
  const node = { id: 'job', name: `Schritt ${name}`, kind: 'human' as const, x: 0, y: 0, width: 20, height: 20 }
  return { id, name, version: '1', lanes: [], flows: [], nodes: [node] }
}
function plan(id: string, targets: string[]) {
  const permissions = targets.map((target) => ({
    key: `${id}-${target}`,
    right: 'human' as const,
    target,
    level: 'read-only' as const,
    nodeIds: ['job'],
    selected: false as const
  }))
  return { id, version: '1', file: `${id}.bpmn`, permissions }
}
const called = (id: string, name: string, granted: boolean): CalledWorkflow => ({
  plan: plan(id, ['a', 'b']),
  definition: definition(id, name),
  granted
})

async function mount(calls: CalledWorkflow[]) {
  const api = createFakeApi()
  const start = vi.fn(() => ({ reason: 'denied' as const }))
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.preview, () => ({ plan: plan('haupt', []), calls }))
  api.answer(workflowRuns.start, start)
  const { wrapper } = mountWithApp(RunStartDialog, {
    api,
    attach: true,
    language: 'de',
    props: { definition: definition('haupt', 'Haupt'), file: 'haupt.bpmn', disabled: false }
  })
  await flushPromises()
  return { wrapper, api, primary: () => wrapper.get('button.primary') }
}

it('gruppiert die Rechte je aufgerufenem Workflow und startet erst nach allen Freigaben', async () => {
  const { wrapper, api, primary } = await mount([called('kind', 'Kind', false), called('enkel', 'Enkel', false)])
  const groups = wrapper.findAll('[data-workflow]')
  expect(groups.map((g) => g.get('strong').text())).toEqual(['Kind · 1', 'Enkel · 1'])
  expect(groups[0]?.text()).toContain('Freigabe fehlt')
  expect(groups[0]?.text()).toContain('Schritt Kind')
  await groups[0]?.get('input').setValue(true)
  expect(groups[0]?.text()).toContain('Freigegeben')
  expect(primary().attributes('disabled')).toBeDefined()
  // Einzeln ausgewählt zählt genauso wie über die Gruppe.
  for (const box of groups[1]?.findAll('.grant input') ?? []) await box.setValue(true)
  expect(primary().attributes('disabled')).toBeUndefined()
  await primary().trigger('click')
  await flushPromises()
  const sent = vi.mocked(api.workflowRuns.start).mock.calls[0]?.[0]
  expect(sent?.calls?.map((item) => [item.plan.id, item.keys])).toEqual([
    ['kind', ['kind-a', 'kind-b']],
    ['enkel', ['enkel-a', 'enkel-b']]
  ])
})

it('zeigt eine schon freigegebene Fassung nur als Wort', async () => {
  const { wrapper, primary } = await mount([called('kind', 'Kind', true)])
  expect(wrapper.get('[data-workflow=kind]').text()).toBe('Kind · 1Freigegeben')
  expect(wrapper.find('[data-workflow=kind] input').exists()).toBe(false)
  expect(primary().attributes('disabled')).toBeUndefined()
})

it('wählt mit einem Haken alle Rechte samt denen der Aufrufe und nimmt sie wieder zurück (workflows/81)', async () => {
  const { wrapper, api, primary } = await mount([called('kind', 'Kind', false), called('enkel', 'Enkel', true)])
  const boxes = () => wrapper.findAll<HTMLInputElement>('input[type=checkbox]').map(({ element }) => element.checked)
  const all = wrapper.get<HTMLInputElement>('[data-action=all-rights] input')
  expect(boxes().some(Boolean)).toBe(false)
  expect(wrapper.get('[data-action=all-rights]').text()).toContain('0 / 2')
  await all.setValue(true)
  expect(boxes().every(Boolean)).toBe(true)
  expect(primary().attributes('disabled')).toBeUndefined()
  // Ein einzelnes Recht lässt sich danach abwählen.
  await wrapper.get('.grant input').setValue(false)
  expect(all.element.checked).toBe(false)
  expect(all.element.indeterminate).toBe(true)
  expect(wrapper.get('[data-action=all-rights]').text()).toContain('1 / 2')
  expect(primary().attributes('disabled')).toBeDefined()
  await all.setValue(true)
  await all.setValue(false)
  expect(boxes().some(Boolean)).toBe(false)
  await all.setValue(true)
  await primary().trigger('click')
  await flushPromises()
  const sent = vi.mocked(api.workflowRuns.start).mock.calls[0]?.[0]
  expect(sent?.calls?.map((item) => [item.plan.id, item.keys])).toEqual([['kind', ['kind-a', 'kind-b']]])
})
