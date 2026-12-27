import { it, expect, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import RunControls from '@src/renderer/src/components/workflows/monitor/RunControls.vue'
import { startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import type { WorkflowRun, WorkflowCheckpoint } from '@src/shared/workflows/journal'

it('bietet nach dem Abgleich nur die konfigurierte Rücknahme an und führt sie bei Ablehnung nicht aus', async () => {
  const shape = { x: 1, y: 1, width: 20, height: 30 }
  const definition: WorkflowDefinition = {
    id: 'w',
    version: 'v1',
    name: 'Test',
    lanes: [],
    nodes: [
      { ...shape, id: 's', kind: 'start' },
      { ...shape, id: 'job', kind: 'service', settings: { completion: 'result' } },
      {
        ...shape,
        id: 'undo',
        kind: 'service',
        settings: { completion: 'result', action: { kind: 'command', target: 'cleanup', compensates: 'job' } }
      },
      { ...shape, id: 'e', kind: 'end' }
    ],
    flows: [
      { id: 'one', sourceId: 's', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'undo' },
      { id: 'three', sourceId: 'undo', targetId: 'e' }
    ]
  }
  const start = startWorkflow(definition, 'run')
  if ('reason' in start) throw new Error(start.reason)
  const point: WorkflowCheckpoint = {
    at: 1,
    sequence: 1,
    kind: 'cancel',
    issued: [],
    state: { ...start.state, status: 'cancelled', completed: ['job'] }
  }
  const run: WorkflowRun = { runId: 'run', definition, checkpoints: [point] }
  const { wrapper } = mountWithApp(RunControls, { props: { run, point } })
  const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValue(false)
  const change = vi.spyOn(useWorkflowRunsStore(), 'change')
  expect(wrapper.find('[data-action=compensate]').exists()).toBe(false)
  await wrapper.setProps({ point: { ...point, state: { ...point.state, pending: [] } } })
  await wrapper.get('[data-action=compensate]').trigger('click')
  expect(confirm).toHaveBeenCalledOnce()
  expect(change).not.toHaveBeenCalled()
  expect(wrapper.text()).toContain('Neu starten')
  expect(wrapper.text()).toContain('Abzweigen')
  const store = useWorkflowRunsStore()
  store.items = [
    {
      run: {
        ...run,
        runId: 'next',
        checkpoints: [{ ...point, kind: 'restart' }],
        source: { kind: 'restart', runId: run.runId, sequence: point.sequence }
      },
      usage: []
    }
  ]
  await wrapper.vm.$nextTick()
  expect(wrapper.text()).not.toContain('Neu starten')
  expect(wrapper.text()).toContain('Abzweigen')
  store.items = []
  const singleTask = { ...run, testNodeId: 'job' }
  await wrapper.setProps({ run: singleTask })
  expect(wrapper.find('[data-action=compensate]').exists()).toBe(false)
  expect(wrapper.text()).not.toContain('Neu starten')
  expect(wrapper.text()).not.toContain('Abzweigen')
})
