import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import RunStartDialog from '@src/renderer/src/components/workflows/monitor/RunStartDialog.vue'

it('beschränkt den echten Einzeltest auf die gewählte Aufgabe und verlangt eine ausdrückliche Bestätigung', async () => {
  const api = createFakeApi()
  const task = {
    id: 'a',
    kind: 'service' as const,
    x: 0,
    y: 0,
    width: 168,
    height: 86,
    settings: {
      action: { kind: 'command', target: 'build' },
      inputs: [{ name: 'branch', type: 'string', binding: 'start.branch', required: true }]
    }
  }
  const definition: WorkflowDefinition = { id: 'd', version: '1', name: 'Review', nodes: [task], lanes: [], flows: [] }
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.preview, () => ({
    plan: {
      id: 'd',
      version: '1',
      file: 'f',
      permissions: [
        { key: 'one', target: 'build', right: 'command', level: 'full', nodeIds: ['a'], selected: false },
        { key: 'two', target: 'publish', right: 'command', level: 'full', nodeIds: ['b'], selected: false }
      ]
    }
  }))
  api.answer(workflowRuns.testService, () => ({ runId: 'test' }))
  const { wrapper } = mountWithApp(RunStartDialog, { props: { definition, file: 'f', disabled: false, task }, api })
  await flushPromises()
  expect(wrapper.text()).toContain('build')
  expect(wrapper.text()).not.toContain('publish')
  expect(wrapper.findAll('.grant')).toHaveLength(1)
  const button = wrapper.get('footer .primary')
  expect(button.attributes('disabled')).toBeDefined()
  await wrapper.get('.field input').setValue('main')
  await wrapper.get('.grant input').setValue(true)
  expect(api.workflowRuns.testService).not.toHaveBeenCalled()
  await button.trigger('click')
  await flushPromises()
  expect(api.workflowRuns.testService).toHaveBeenCalledWith(
    expect.objectContaining({
      nodeId: 'a',
      confirmed: true,
      run: expect.objectContaining({ keys: ['one'], values: { 'start.branch': 'main' } })
    })
  )
  expect(api.workflowRuns.start).not.toHaveBeenCalled()
  wrapper.unmount()
})
