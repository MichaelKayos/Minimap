/** Die Rechte im Inspektor und in den Freigaben eines Laufs (cli-aufrufe/51): `workspace` heißt „Bearbeiten“. */
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import WorkflowExecution from '@src/renderer/src/components/workflows/inspector/WorkflowExecution.vue'
import RunPermissions from '@src/renderer/src/components/workflows/monitor/RunPermissions.vue'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'

const node: WorkflowNode = { kind: 'prompt', id: 'n', x: 0, y: 0, width: 168, height: 86 }
const base: WorkflowDefinition = { id: 'w', name: 'Review', nodes: [node], lanes: [], flows: [] }

it('bietet read-only, workspace und full mit ihrem Wort und schreibt workspace', async () => {
  const { wrapper } = mountWithApp(WorkflowExecution, { props: { doc: base, node } })
  const select = wrapper.get<HTMLSelectElement>('[name=rights]')
  expect(select.findAll('option').map((option) => [option.element.value, option.text()])).toEqual([
    ['', 'Erben · Nur lesen'],
    ['read-only', 'Nur lesen'],
    ['workspace', 'Bearbeiten'],
    ['full', 'Vollzugriff']
  ])
  await select.setValue('workspace')
  expect(wrapper.emitted('patch')?.[0]).toEqual([{ rights: 'workspace' }])
})

it.each(['edit', 'workspace'])('zeigt gespeichertes „%s“ als workspace, eigen und geerbt', async (rights) => {
  const { wrapper } = mountWithApp(WorkflowExecution, {
    props: { doc: { ...base, settings: { rights } }, node: { ...node, settings: { rights } } }
  })
  const select = () => wrapper.get<HTMLSelectElement>('[name=rights]')
  expect(select().element.value).toBe('workspace')
  await wrapper.setProps({ node })
  expect(select().element.value).toBe('')
  expect(select().get('option').text()).toBe('Erben · Bearbeiten')
})

it('nennt die Stufe einer Freigabe „Bearbeiten“, nicht wie die Isolation „Arbeitsordner“', async () => {
  const { wrapper } = mountWithApp(RunPermissions, { props: { definition: base, modelValue: [] } })
  useWorkflowRunsStore().plan = {
    id: 'w',
    version: '1',
    file: 'w.json',
    permissions: [{ key: 'k', right: 'prompt', target: 'new', level: 'workspace', nodeIds: ['n'], selected: false }]
  }
  await flushPromises()
  expect(wrapper.get('.grant .hint').text()).toContain('Bearbeiten')
})
