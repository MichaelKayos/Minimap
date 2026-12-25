import { it, expect, vi } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'
import { startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import ServiceTestResult from '@src/renderer/src/components/workflows/monitor/ServiceTestResult.vue'
import RunEvidence from '@src/renderer/src/components/workflows/monitor/RunEvidence.vue'

const box = { x: 0, y: 0, width: 40, height: 40 }
const job = {
  ...box,
  id: 'job',
  kind: 'prompt' as const,
  name: 'Review',
  settings: {
    session: 'selected',
    rights: 'full',
    isolation: 'workspace',
    sessionName: 'abc',
    completion: 'confirmation',
    outputs: [{ name: 'report', type: 'file' }]
  }
}
const definition: WorkflowDefinition = {
  id: 'def',
  name: 'Review',
  version: '1',
  lanes: [],
  nodes: [{ ...box, id: 's', kind: 'start' }, job, { ...box, id: 'e', kind: 'end' }],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'e' }
  ]
}
function open(artifact: string, completed = true) {
  const start = startWorkflow(definition, 'run')
  if ('reason' in start) throw Error(start.reason)
  const cmd = start.commands[0]!
  const { runId, revision, nodeId, invocationId } = cmd
  const state = {
    ...start.state,
    pending: start.state.pending.map((item) => ({ ...item, status: 'unknown' as const })),
    status: 'blocked' as const
  }
  const questionId = JSON.stringify({ runId, revision, nodeId, invocationId, sessionId: 'abc' })
  const run: WorkflowRun = {
    definition,
    runId,
    checkpoints: [
      { sequence: 1, kind: 'start', at: 10, issued: [invocationId], state: start.state },
      { sequence: 2, kind: 'recover', at: 15, issued: [], state }
    ]
  }
  if (completed) {
    run.checkpoints[1] = {
      sequence: 2,
      kind: 'ask',
      at: 12,
      invocationId,
      questionId,
      state: { ...state, pending: [{ ...state.pending[0]!, status: 'waiting', questionId }] },
      issued: []
    }
    run.checkpoints.push({
      sequence: 3,
      at: 15,
      kind: 'complete',
      invocationId,
      issued: [],
      state: {
        ...state,
        status: 'completed',
        completed: ['job'],
        values: { 'job.report': artifact, 'job.other': 'private.txt' },
        pending: [],
        tokens: []
      }
    })
  }
  return mountWithApp(RunEvidence, { props: { run, point: run.checkpoints.at(-1)! } })
}
it('öffnet die bekannte Session nur lesend und nur deklarierte relative Dateien', async () => {
  const { wrapper } = open('docs/check.md')
  const viewOpen = useViewOpenStore()
  const read = vi.spyOn(viewOpen, 'showAlone').mockResolvedValue(true)
  const file = vi.spyOn(viewOpen, 'showFile').mockResolvedValue(true)
  useSessionsStore().sessions = [
    {
      id: sid('abc'),
      title: 'Prüfung',
      archived: false,
      cwd: '/a',
      lastActivity: 5,
      status: 'ended',
      location: 'nowhere'
    }
  ]
  await wrapper.vm.$nextTick()
  expect(wrapper.text()).toContain('beendet')
  expect(wrapper.text()).not.toContain('private.txt')
  await wrapper.get('[data-run-session]').trigger('click')
  expect(read).toHaveBeenCalledWith({ kind: 'session', id: 'abc', reading: true })
  await wrapper.get('[data-run-file]').trigger('click')
  expect(file).toHaveBeenCalledWith('docs/check.md')
  wrapper.unmount()
})
it('zeigt Artefakte isolierter Worktrees ohne Verweis auf eine gleichnamige Projektdatei', async () => {
  const { wrapper } = open('result.md')
  const { run } = wrapper.props()
  const nodes = run.definition.nodes.map((n) =>
    n.id === job.id ? { ...job, settings: { ...job.settings, isolation: 'worktree' } } : n
  )
  await wrapper.setProps({ run: { ...run, definition: { ...run.definition, nodes } } })
  expect(wrapper.text()).toContain('Datei im isolierten Worktree · result.md')
  expect(wrapper.find('[data-run-file]').exists()).toBe(false)
  wrapper.unmount()
})
it('bietet bei der Wiederaufnahme nur Hinweise und startet keine abwesende Session', async () => {
  const { wrapper } = open('missing.txt', false)
  useSessionsStore().sessions = []
  await wrapper.vm.$nextTick()
  expect(wrapper.text()).toContain('abc')
  expect(wrapper.find('[data-run-session]').exists()).toBe(false)
  expect(wrapper.find('[data-run-file]').exists()).toBe(false)
  wrapper.unmount()
})
it('zeigt Dauer und Resultat des geprüften Einzeltests an', async () => {
  const { wrapper } = open('result.md')
  const { run, point } = wrapper.props()
  const { wrapper: result } = mountWithApp(ServiceTestResult, { props: { run: { ...run, testNodeId: 'job' }, point } })
  expect(result.text()).toContain('5 ms')
  expect(result.text()).toContain('result.md')
  result.unmount()
  wrapper.unmount()
})
it.each(['../extern', 'C:/fremd', 'https://example.com', '/etc/passwd', 'folder/../secret'])(
  'öffnet kein fremdes Ziel %s',
  (path) => {
    const { wrapper } = open(path)
    expect(wrapper.find('[data-run-file]').exists()).toBe(false)
    wrapper.unmount()
  }
)

it('sagt bei einem Auftrag, der sicher nicht hinausging, dass nichts gesendet wurde', async () => {
  const { wrapper } = open('result.md', false)
  expect(wrapper.text()).toContain('Ausgang offen')
  const { run } = wrapper.props()
  const [start, last] = run.checkpoints
  const failed = {
    ...last!,
    kind: 'fail' as const,
    blockedBy: 'unsupported-session' as const,
    invocationId: last!.state.pending[0]!.invocationId,
    state: {
      ...last!.state,
      status: 'failed' as const,
      pending: [{ ...last!.state.pending[0]!, status: 'failed' as const }]
    }
  }
  await wrapper.setProps({ run: { ...run, checkpoints: [start!, failed] }, point: failed })
  expect(wrapper.text()).toContain('Nichts gesendet')
  expect(wrapper.text()).not.toContain('Ausgang offen')
  wrapper.unmount()
})
