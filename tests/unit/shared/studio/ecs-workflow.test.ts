import { expect, it } from 'vitest'
import { workflowObjects, workflowSignals, workflowAreas, workflowChanges } from '@src/shared/studio/ecs-workflow'
import { editWorkflow } from '@src/shared/workflows/edit'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import concepts from '@fixtures/studio/workflow-concepts.json'

const box = { x: 1, y: 1, width: 90, height: 30 }
const doc: WorkflowDefinition = {
  id: 'review',
  name: 'Review',
  nodes: [
    { ...box, kind: 'subprocess', id: 'part' },
    { ...box, kind: 'start', id: 'start', name: 'Start', parentId: 'part' },
    { ...box, kind: 'end', id: 'end', parentId: 'part' }
  ],
  lanes: [{ ...box, id: 'lane' }],
  flows: [{ id: 'flow', sourceId: 'start', targetId: 'end' }]
}

it('zeigt den Unterschied einer Ergänzung und nimmt sie ohne Eingriff ins Original zurück', () => {
  const updated = editWorkflow(
    { present: doc, past: [], future: [] },
    { kind: 'addNode', node: { ...box, id: 'new', kind: 'service', settings: { prompt: 'privat' } } }
  )
  if ('reason' in updated) throw Error(updated.reason)
  expect(workflowChanges(doc, updated.present)).toEqual([{ id: 'new', kind: 'added' }])
  const reverted = editWorkflow(updated, { kind: 'undo' })
  if ('reason' in reverted) throw Error(reverted.reason)
  expect(workflowChanges(doc, reverted.present)).toEqual([])
})

it('unterscheidet gleichnamige Elemente nach Prozess, Fassung, Pfad und ID', () => {
  const rows = workflowObjects(doc, 'a')
  expect(rows).toHaveLength(5)
  expect(rows[1]?.path).toEqual(['part'])
  expect(rows.at(-1)?.path).toEqual(['part'])
  const key = rows[1]?.key
  expect(workflowObjects({ ...doc, id: 'other' }, 'a')[1]?.key).not.toBe(key)
  expect(workflowObjects({ ...doc, version: 'v2' }, 'a')[1]?.key).not.toBe(key)
  expect(workflowObjects(doc, 'b')[1]?.key).not.toBe(key)
  expect(workflowObjects({ ...doc, nodes: doc.nodes.map((n) => ({ ...n, name: 'Neu' })) }, 'a')[1]?.key).toBe(key)
})
it('deckt alle 56 Bezüge des Prototyps genau einmal mit den zehn Workflow-Bereichen ab', () => {
  expect(workflowAreas).toHaveLength(10)
  const ids = workflowAreas.flatMap((area) => concepts[area.id])
  expect(ids.sort((a, b) => a - b)).toEqual(
    Array.from({ length: 58 }, (_, i) => i + 1).filter((id) => id !== 27 && id !== 28)
  )
})

function signals(trigger: unknown, wait: unknown) {
  const definition: WorkflowDefinition = {
    ...doc,
    nodes: [
      ...doc.nodes,
      { ...box, id: 's', kind: 'start', settings: { trigger } },
      { ...box, id: 'h', parentId: 'part', kind: 'human', settings: { completion: 'result', wait } }
    ]
  }
  return workflowSignals(definition, '/a')
}
it('verknüpft den äußeren Start und einen eingebetteten Wartepunkt ohne Pfade oder Filterwerte', () => {
  const links = signals({ kind: 'file', path: 'docs/secret.md' }, { kind: 'git' })
  expect(links).toEqual([
    { id: 's', role: 'start', source: { kind: 'file', events: ['files.changed'] } },
    { id: 'h', role: 'wait', source: { kind: 'git', events: ['git.head-moved', 'git.branch-changed'] } }
  ])
  expect(workflowSignals(doc, '/a')).toEqual([])
})
it('nutzt die Projektgrenze des Ereigniskatalogs und meldet unsichtbare Pfade', () => {
  const event = { kind: 'event', event: 'files.changed', where: { environment: '/a' } }
  const links = signals(event, { ...event, where: { environment: '/b' } })
  expect(links[0]?.source).toEqual({ kind: 'event', events: ['files.changed'] })
  expect(links[1]?.source).toEqual({ kind: 'invalid' })
  expect(signals({ kind: 'file', path: '.git/HEAD' }, {}).map((l) => l.source.kind)).toEqual([
    'unwatchedPath',
    'invalid'
  ])
})
it('zeigt Zeitplan und Wartezeit ohne Uhr oder Aktivierung', () => {
  expect(
    signals({ kind: 'schedule', minutes: 30, limit: 2, missed: 'latest' }, { kind: 'timer', minutes: 15 }).map(
      (l) => l.source
    )
  ).toEqual([
    { kind: 'schedule', minutes: 30, missed: 'latest' },
    { kind: 'timer', minutes: 15 }
  ])
})

it('zeigt eine benannte Entscheidung ohne Kennung oder freigebende Antwort', () => {
  const wait = { kind: 'decision', interactionId: 'privat', approve: ['vertraulich'] }
  expect(signals({}, wait)[1]?.source).toEqual({ kind: 'decision' })
  expect(signals({}, { ...wait, approve: [] })[1]?.source).toEqual({ kind: 'invalid' })
})
