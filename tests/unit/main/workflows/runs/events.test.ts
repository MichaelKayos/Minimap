import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createWorkflowRuns } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'

const box = { x: 0, y: 0, width: 20, height: 30 }
const def: WorkflowDefinition = {
  id: 'review',
  version: '1',
  name: 'Beispiel',
  nodes: [
    { ...box, id: 's', kind: 'start' },
    { ...box, id: 'job', kind: 'service', settings: { completion: 'result' } },
    { ...box, id: 'e', kind: 'end' }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'e' }
  ],
  lanes: []
}
const env = absolutePath('/a')
let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'workflow-events-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))
const data = () => createAppData((name) => join(folder, name))

function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function start(runId = 'r') {
  const events = recordingEvents()
  const runs = createWorkflowRuns(jsonWorkflows(data()), env, { now: () => 1000, events })
  const command = value(runs.start(def, runId)).commands[0]
  if (!command) throw new Error('Auftrag fehlt')
  const ref = { runId, revision: command.revision, invocationId: command.invocationId }
  return { events, runs, ref }
}

describe('Ereignisse der Workflow-Läufe aus dem Laufjournal', () => {
  it('ein Lauf meldet Start, Ende der Aufgabe und Ende in der Folge seiner Prüfpunkte', () => {
    const { events, runs, ref } = start()
    expectEvent(events, 'workflow.run-started', {
      environment: '/a',
      workflow: 'review',
      run: 'r',
      trigger: 'manual'
    })
    expect(events.events[0]?.payload).not.toHaveProperty('source')
    value(runs.apply({ ...ref, kind: 'complete' }, 1))
    expectEvent(events, 'workflow.task-ended', { environment: '/a', run: 'r', task: 'job', outcome: 'completed' })
    expectEvent(events, 'workflow.run-ended', { environment: '/a', run: 'r', outcome: 'completed' })
    expect(events.names()).toEqual(['workflow.run-started', 'workflow.task-ended', 'workflow.run-ended'])
  })

  it('eine Frage wartet auf dich, die Antwort setzt fort, ohne die Aufgabe zu beenden', () => {
    const { events, runs, ref } = start()
    value(runs.apply({ ...ref, kind: 'ask', questionId: 'q' }, 1))
    expectEvent(events, 'workflow.run-waiting', { environment: '/a', run: 'r', for: 'human' })
    const answered = value(runs.apply({ ...ref, kind: 'answer', questionId: 'q', answer: 'ja' }, 2))
    expectEvent(events, 'workflow.run-resumed', { environment: '/a', run: 'r' })
    const resume = answered.commands[0]
    if (!resume) throw new Error('Auftrag fehlt')
    value(runs.apply({ ...ref, invocationId: resume.invocationId, kind: 'complete' }, 3))
    expect(events.names()).toEqual([
      'workflow.run-started',
      'workflow.run-waiting',
      'workflow.run-resumed',
      'workflow.task-ended',
      'workflow.run-ended'
    ])
  })

  it('Pause wartet auf dich, Fortsetzen meldet run-resumed, Stopp das Ende mit stopped', () => {
    const { events, runs, ref } = start()
    value(runs.apply({ runId: 'r', revision: ref.revision, kind: 'pause' }, 1))
    value(runs.apply({ runId: 'r', revision: ref.revision, kind: 'resume' }, 2))
    value(runs.apply({ runId: 'r', revision: ref.revision, kind: 'stop' }, 3))
    expect(events.names()).toEqual([
      'workflow.run-started',
      'workflow.run-waiting',
      'workflow.run-resumed',
      'workflow.run-ended'
    ])
    expectEvent(events, 'workflow.run-ended', { outcome: 'stopped' })
    expectNoEvent(events, 'workflow.task-ended')
  })

  it('ein Fehlschlag beendet Aufgabe und Lauf mit failed; eine Wiederholung setzt fort', () => {
    const { events, runs, ref } = start()
    value(runs.apply({ ...ref, kind: 'fail' }, 1))
    expectEvent(events, 'workflow.task-ended', { task: 'job', outcome: 'failed' })
    expectEvent(events, 'workflow.run-ended', { outcome: 'failed' })
    value(runs.apply({ ...ref, kind: 'retry', safeToRepeat: true }, 2))
    expect(events.names().at(-1)).toBe('workflow.run-resumed')
  })

  it('eine Grenze des Budgets wartet mit limit, ein Stopp dort nennt die Grenze', () => {
    const { events, runs, ref } = start()
    value(runs.hold('r', 1, ref.invocationId, 'budget'))
    expectEvent(events, 'workflow.task-ended', { task: 'job', outcome: 'skipped' })
    expectEvent(events, 'workflow.run-waiting', { environment: '/a', run: 'r', for: 'limit', limit: 'budget' })
    value(runs.apply({ runId: 'r', revision: ref.revision, kind: 'stop' }, 2))
    expectEvent(events, 'workflow.run-ended', { outcome: 'stopped', limit: 'budget' })
  })

  it('eine erreichte Zahl der Schritte wartet mit limit: steps', () => {
    const events = recordingEvents()
    const runs = createWorkflowRuns(jsonWorkflows(data()), env, { events })
    value(runs.start(def, 'r', {}, { maxSteps: 1 }))
    expectEvent(events, 'workflow.run-waiting', { for: 'limit', limit: 'steps' })
  })

  it('ein unklarer Ausgang wartet auf dich und meldet die Aufgabe als unknown', () => {
    const { events, runs, ref } = start()
    value(runs.apply({ ...ref, kind: 'unknown' }, 1))
    expectEvent(events, 'workflow.task-ended', { outcome: 'unknown' })
    expectEvent(events, 'workflow.run-waiting', { for: 'human' })
    value(runs.apply({ ...ref, kind: 'reconcile', outcome: 'completed' }, 2))
    expectEvent(events, 'workflow.task-ended', { outcome: 'completed' })
    expect(events.names().at(-1)).toBe('workflow.run-ended')
  })

  it('Neustart der App: ein offener Lauf endet einmal mit unknown, ein zweiter Neustart meldet nichts', () => {
    start()
    const first = recordingEvents()
    const again = createWorkflowRuns(jsonWorkflows(data()), env, { events: first })
    value(again.recover('r', 1))
    expectEvent(first, 'workflow.task-ended', { environment: '/a', run: 'r', task: 'job', outcome: 'unknown' })
    expectEvent(first, 'workflow.run-ended', { environment: '/a', run: 'r', outcome: 'unknown' })
    expect(first.names()).toEqual(['workflow.task-ended', 'workflow.run-ended'])
    const second = recordingEvents()
    value(createWorkflowRuns(jsonWorkflows(data()), env, { events: second }).recover('r', 2))
    expect(second.names()).toEqual([])
  })

  it('Neustart der App: ein Lauf, der nur wartet, meldet nichts', () => {
    const { runs, ref } = start()
    value(runs.apply({ ...ref, kind: 'ask', questionId: 'q' }, 1))
    const later = recordingEvents()
    value(createWorkflowRuns(jsonWorkflows(data()), env, { events: later }).recover('r', 2))
    expect(later.names()).toEqual([])
  })

  it('Neustart und Abzweigung nennen den Ursprung als source', () => {
    const { events, runs, ref } = start()
    value(runs.apply({ ...ref, kind: 'fail' }, 1))
    value(runs.restart('r', 2, 'next'))
    value(runs.fork('r', 1, 'branch'))
    expectEvent(events, 'workflow.run-started', { environment: '/a', run: 'next', source: 'r', trigger: 'manual' })
    expectEvent(events, 'workflow.run-started', { environment: '/a', run: 'branch', source: 'r' })
  })

  it('Testläufe melden nichts', () => {
    const events = recordingEvents()
    const runs = createWorkflowRuns(jsonWorkflows(data()), env, { events })
    const action = { action: { kind: 'command', target: 'build' }, completion: 'result' }
    const tested = { ...def, nodes: def.nodes.map((n) => (n.id === 'job' ? { ...n, settings: action } : n)) }
    const approved = { id: 'review', version: '1', file: 'review.bpmn', permissions: [] }
    const command = value(runs.test(tested, 't', 'job', {}, approved)).commands[0]
    if (!command) throw new Error('Auftrag fehlt')
    value(
      runs.apply({ runId: 't', revision: command.revision, invocationId: command.invocationId, kind: 'complete' }, 1)
    )
    expect(events.names()).toEqual([])
  })

  it.each([
    [{ kind: 'schedule', minutes: 5, limit: 1, missed: 'skip' }, 'schedule', undefined],
    [{ kind: 'completion', workflowId: 'other' }, 'completion', 'done'],
    [{ kind: 'git' }, 'event', undefined]
  ] as const)('ein Auslöser %o startet mit trigger %s', (startTrigger, expected, from) => {
    const events = recordingEvents()
    const runs = createWorkflowRuns(jsonWorkflows(data()), env, { events })
    const nodes = def.nodes.map((n) => (n.kind === 'start' ? { ...n, settings: { trigger: startTrigger } } : n))
    value(runs.start({ ...def, nodes }, 'r', {}, undefined, undefined, undefined, { key: 'done', lineage: [] }))
    const [started] = expectEvent(events, 'workflow.run-started', { trigger: expected })
    expect(started?.payload.source).toBe(from)
  })

  it('ein Warteknoten mit Zeitgeber wartet auf timer, mit Ereignis auf event', () => {
    for (const [wait, expected] of [
      [{ kind: 'timer', minutes: 1 }, 'timer'],
      [{ kind: 'git' }, 'event']
    ] as const) {
      const events = recordingEvents()
      const runs = createWorkflowRuns(jsonWorkflows(data()), env, { events })
      const nodes = def.nodes.map((n) =>
        n.id === 'job' ? { ...n, kind: 'human' as const, settings: { wait, completion: 'result' } } : n
      )
      const id = 'w-' + expected
      const command = value(runs.start({ ...def, nodes }, id)).commands[0]
      if (!command) throw new Error('Auftrag fehlt')
      const questionId = JSON.stringify({ wait: true, stamp: '', due: 100 })
      value(runs.apply({ runId: id, revision: 0, invocationId: command.invocationId, kind: 'ask', questionId }, 1))
      expectEvent(events, 'workflow.run-waiting', { environment: '/a', run: id, for: expected })
    }
  })

  it('ein Abbruch beendet auch die aufgerufenen Läufe, schon beendete melden nichts mehr', () => {
    const events = recordingEvents()
    const runs = createWorkflowRuns(jsonWorkflows(data()), env, { events })
    value(runs.start(def, 'root'))
    const child = value(runs.start(def, 'child', {}, undefined, undefined, { runId: 'root', sequence: 1 }))
    const done = value(runs.start(def, 'done', {}, undefined, undefined, { runId: 'root', sequence: 1 }))
    expectEvent(events, 'workflow.run-started', { environment: '/a', run: 'child', source: 'root' })
    const finished = done.commands[0]
    if (!finished || !child.commands[0]) throw new Error('Auftrag fehlt')
    value(runs.apply({ runId: 'done', revision: 0, invocationId: finished.invocationId, kind: 'complete' }, 1))
    const before = events.names().length
    value(runs.apply({ runId: 'root', revision: 0, kind: 'cancel' }, 1))
    expect(events.events.slice(before).map((event) => [event.name, event.payload])).toEqual([
      ['workflow.run-ended', { environment: '/a', run: 'root', outcome: 'cancelled' }],
      ['workflow.run-ended', { environment: '/a', run: 'child', outcome: 'cancelled' }]
    ])
  })

  it('ein geklärter Ausgang nach unknown meldet run-ended noch einmal, ohne run-resumed', () => {
    const { ref } = start()
    const events = recordingEvents()
    const runs = createWorkflowRuns(jsonWorkflows(data()), env, { events })
    value(runs.recover('r', 1))
    value(runs.apply({ ...ref, kind: 'reconcile', outcome: 'completed' }, 2))
    expect(events.events.map((event) => [event.name, event.payload])).toEqual([
      ['workflow.task-ended', { environment: '/a', run: 'r', task: 'job', outcome: 'unknown' }],
      ['workflow.run-ended', { environment: '/a', run: 'r', outcome: 'unknown' }],
      ['workflow.task-ended', { environment: '/a', run: 'r', task: 'job', outcome: 'completed' }],
      ['workflow.run-ended', { environment: '/a', run: 'r', outcome: 'completed' }]
    ])
  })
})
