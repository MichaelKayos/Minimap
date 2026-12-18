import RunBar from '@src/renderer/src/components/workflows/monitor/RunBar.vue'
import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflowRuns, type MonitoredRun } from '@src/shared/contract/workflow-runs'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { startWorkflow } from '@src/shared/workflows/engine'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { runReport, nodeStatuses } from '@src/renderer/src/workflows/run-report'
import { de } from '@src/shared/i18n/de'
import RunStartDialog from '@src/renderer/src/components/workflows/monitor/RunStartDialog.vue'
import RunMonitor from '@src/renderer/src/components/workflows/monitor/RunMonitor.vue'

const shape = { x: 1, y: 0, width: 40, height: 40 }
const definition: WorkflowDefinition = {
  id: 'review',
  name: 'Review',
  version: 'published',
  lanes: [],
  nodes: [
    { ...shape, id: 's', kind: 'start' },
    { ...shape, id: 'approval', kind: 'human', settings: { completion: 'confirmation' } },
    { ...shape, id: 'e', kind: 'end' }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'approval' },
    { id: 'two', sourceId: 'approval', targetId: 'e' }
  ]
}
function item(): MonitoredRun {
  const started = startWorkflow(definition, 'run')
  if ('reason' in started) throw new Error(started.reason)
  const { state, commands } = started
  return {
    run: {
      runId: 'run',
      definition,
      checkpoints: [{ sequence: 1, issued: commands.map((cmd) => cmd.invocationId), kind: 'start', at: 10, state }]
    },
    usage: [{ nodeId: 'approval', invocationId: 3, estimate: { cost: 5 }, measured: { cost: 3 } }]
  }
}
it('fordert pro Recht eine ausdrückliche Auswahl vor dem Start', async () => {
  const api = createFakeApi()
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.preview, () => ({
    plan: {
      id: 'review',
      version: 'published',
      file: 'f',
      permissions: [
        { right: 'human', key: 'k', target: 'human:local', nodeIds: ['approval'], level: 'read-only', selected: false }
      ]
    }
  }))
  const { wrapper } = mountWithApp(RunStartDialog, {
    props: { definition, file: 'f', disabled: false },
    api,
    attach: true,
    language: 'de'
  })
  await flushPromises()
  expect(wrapper.get('button.primary').attributes('disabled')).toBeDefined()
  await wrapper.get('input[type=checkbox]').setValue(true)
  expect(wrapper.get('button.primary').attributes('disabled')).toBeUndefined()
  expect(wrapper.text()).toContain('human:local')
})
it('zeigt den echten Lauf mit Quellfassung und ohne Zurücksetzen der Simulation', async () => {
  const api = createFakeApi()
  api.answer(workflowRuns.list, () => ({ items: [item()] }))
  const { wrapper } = mountWithApp(RunMonitor, {
    props: { runId: 'run', active: true },
    api,
    stubs: { WorkflowCanvas: true },
    language: 'en'
  })
  await flushPromises()
  expect(useWorkflowRunsStore().items).toHaveLength(1)
  expect(wrapper.text()).toContain('Source version published')
  expect(wrapper.text()).toContain('Running')
  expect(wrapper.text()).not.toContain('Reset')
  expect(wrapper.find('[data-mode="simulate"]').exists()).toBe(false)
})
it.each([
  ['de', 'Bitte auf sein Ende warten.'],
  ['en', 'Wait for it to finish.']
] as const)('erklärt auf %s, warum der Neustart noch gesperrt ist', async (language, message) => {
  const api = createFakeApi()
  api.answer(workflowRuns.list, () => ({ items: [item()] }))
  api.answer(workflowRuns.control, () => ({ reason: 'effectPending' }))
  const { wrapper } = mountWithApp(RunMonitor, {
    props: { runId: 'run', active: true },
    api,
    stubs: { WorkflowCanvas: true },
    language
  })
  await flushPromises()
  await useWorkflowRunsStore().change({ kind: 'restart', runId: 'run', sequence: 1 })
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain(message)
})
it('behält offene Aufgaben und die Unterscheidung zwischen Schätzung und Messwert in beiden Berichten', () => {
  const data = item()
  const report = runReport(data, de.workflows)
  expect(report.markdown).toContain('Schätzung')
  expect(report.markdown).toContain('Messwert')
  expect(report.markdown).toContain('approval')
  expect(JSON.parse(report.json)).toMatchObject({
    steps: [{ kind: 'start' }],
    usage: [{ measured: { cost: 3 } }],
    open: [{ task: 'approval' }]
  })
  const state = data.run.checkpoints[0]?.state
  if (!state) throw new Error('Zustand fehlt')
  expect(nodeStatuses(state, de.workflows)).toEqual({ approval: 'Läuft' })
})

it('zeigt ein Ende ohne Live-Hinweis und markiert Handlungsbedarf', async () => {
  const { run } = item()
  const point = run.checkpoints[0]
  if (!point) throw new Error('Prüfpunkt fehlt')
  point.state.status = 'completed'
  const { wrapper } = mountWithApp(RunBar, {
    props: { run, point, runId: run.runId, embedded: false, snapshot: undefined },
    language: 'en'
  })
  expect(wrapper.get('[role=status]').text()).toBe('Completed')
  await wrapper.setProps({ point: { ...point, state: { ...point.state, status: 'waiting' as const } } })
  expect(wrapper.get('[role=status]').attributes('data-state')).toBe('waiting')
})

it('auf der Seite Workflows ohne eigenen Weg zurück, im Feld mit „Schließen“ (app-rahmen/66)', async () => {
  const { run } = item()
  const point = run.checkpoints[0]
  if (!point) throw new Error('Prüfpunkt fehlt')
  const { wrapper } = mountWithApp(RunBar, {
    props: { run, point, runId: run.runId, embedded: false, snapshot: undefined },
    language: 'de'
  })
  expect(wrapper.text()).not.toContain('Zur Bibliothek')
  expect(wrapper.find('button.quiet').exists()).toBe(false)
  await wrapper.setProps({ embedded: true })
  const close = wrapper.get('button.quiet')
  expect(close.text()).toBe('Schließen')
  await close.trigger('click')
  expect(wrapper.emitted('close')).toHaveLength(1)
})

it.each([0, 42])('übermittelt die Zahl %i und zeigt die boolesche Auswahl auf Deutsch', async (n) => {
  const api = createFakeApi()
  const plan = { id: definition.id, version: 'published', file: 'f', permissions: [] }
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.preview, () => ({ plan }))
  api.answer(workflowRuns.start, () => ({ reason: 'denied' }))
  const doc = {
    ...definition,
    settings: {
      startFields: [
        { name: 'anzahl', type: 'number' },
        { name: 'ok', type: 'boolean', default: false }
      ]
    }
  }
  const { wrapper } = mountWithApp(RunStartDialog, {
    props: { definition: doc, file: 'f', disabled: false },
    api,
    attach: true,
    language: 'de'
  })
  await flushPromises()
  expect(wrapper.get('select').text()).toContain('Nein')
  expect(wrapper.get('select').text()).toContain('Ja')
  await wrapper.get('input[type=number]').setValue(String(n))
  await wrapper.get('button.primary').trigger('click')
  await flushPromises()
  expect(api.workflowRuns.start).toHaveBeenCalledWith(expect.objectContaining({ values: { 'start.anzahl': n } }))
  wrapper.unmount()
})
it('sperrt den Start bei vertauschter Datei trotz gleicher ID und Version', async () => {
  const api = createFakeApi()
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.preview, () => ({
    plan: { id: definition.id, version: 'published', file: 'fremd', permissions: [] }
  }))
  const { wrapper } = mountWithApp(RunStartDialog, {
    props: { definition, file: 'f', disabled: false },
    api,
    attach: true
  })
  await flushPromises()
  expect(api.workflowRuns.preview).toHaveBeenCalledWith({ id: definition.id, version: 'published', file: 'f' })
  expect(wrapper.get('button.primary').attributes('disabled')).toBeDefined()
  expect(useWorkflowRunsStore().problem).toBe('changed')
  wrapper.unmount()
})

it('führt Entscheidung und Überarbeitungsziel in beiden Berichten auf', () => {
  const data = item()
  const start = data.run.checkpoints[0]
  if (!start) throw new Error('Prüfpunkt fehlt')
  data.run.checkpoints.push(
    { ...start, sequence: 2, kind: 'answer', decision: 'revise', targetId: 'approval', questionId: 'privat' },
    { ...start, sequence: 3, kind: 'revise', targetId: 'approval' }
  )
  const report = runReport(data, de.workflows)
  expect(report.markdown).toContain('Überarbeiten · approval')
  expect(report.markdown).toContain('Überarbeitung · approval')
  expect(JSON.parse(report.json).steps[1]).toMatchObject({ decision: 'revise', targetId: 'approval' })
  expect(report.json).not.toContain('privat')
})
