import { nextTick } from 'vue'
import { expect, it } from 'vitest'
import RunMetrics from '@src/renderer/src/components/workflows/monitor/RunMetrics.vue'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import type { MonitoredRun } from '@src/shared/contract/workflow-runs'
import { startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { mountWithApp } from '@tests/unit/mount'

const box = { x: 0, y: 0, width: 20, height: 20 }
const definition: WorkflowDefinition = {
  id: 'review',
  name: 'Review',
  version: '1',
  lanes: [],
  nodes: [
    { ...box, id: 's', kind: 'start' },
    { ...box, id: 'job', name: 'Lesen', kind: 'human', settings: { completion: 'confirmation' } },
    { ...box, id: 'e', kind: 'end' }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'e' }
  ]
}
function item(runId: string): MonitoredRun {
  const begun = startWorkflow(definition, runId)
  if ('reason' in begun) throw new Error(begun.reason)
  const issued = begun.commands.map((command) => command.invocationId)
  const point = { issued, state: begun.state }
  return {
    run: {
      runId,
      definition,
      checkpoints: [
        { ...point, sequence: 1, at: 0, kind: 'start' },
        { ...point, sequence: 2, at: 120000, kind: 'pause', issued: [] }
      ]
    },
    usage: []
  }
}

it('zeigt „Zu wenige Läufe“ und ab fünf Läufen die Werte mit ihrer Zahl', async () => {
  const { wrapper } = mountWithApp(RunMetrics, { language: 'de' })
  expect(wrapper.find('details').exists()).toBe(false)
  const store = useWorkflowRunsStore()
  store.items = ['a', 'b', 'c', 'd'].map(item)
  await nextTick()
  expect(wrapper.get('tbody tr').text()).toBe('LesenZu wenige Läufe4')
  store.items = ['a', 'b', 'c', 'd', 'e'].map(item)
  await nextTick()
  const cells = wrapper.findAll('tbody td').map((cell) => cell.text())
  expect(cells).toEqual(['2 min', '0 s', '0 %', 'Keine Angabe', '5'])
  expect(wrapper.get('a[download]').attributes('href')).toMatch(/^blob:/u)
})
