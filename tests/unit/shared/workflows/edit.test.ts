import { describe, it, expect } from 'vitest'
import { replaceWorkflow, editWorkflow, type WorkflowEdit, type WorkflowHistory } from '@src/shared/workflows/edit'

const box = { x: 4, y: 5, width: 80, height: 20 }
const empty: WorkflowHistory = {
  past: [],
  future: [],
  present: { id: 'wf', name: '', nodes: [], flows: [], lanes: [], settings: { key: 'value' } }
}
function apply(state: WorkflowHistory, change: WorkflowEdit): WorkflowHistory {
  const next = editWorkflow(state, change)
  if ('reason' in next) throw new Error(next.reason)
  return next
}
const lane = apply(empty, { kind: 'addLane', lane: { ...box, id: 'lane', suggestedAgentId: 'agent:other' } })
const agent = apply(lane, {
  kind: 'addNode',
  node: { ...box, id: 'a', kind: 'agent', agentId: 'agent:reviewer', settings: { prompt: 'test' } }
})
const start = apply(agent, { kind: 'addNode', node: { ...box, id: 's', kind: 'start' } })
const connected = apply(start, {
  kind: 'connect',
  flow: {
    id: 'f',
    sourceId: 's',
    targetId: 'a',
    waypoints: [
      { x: 1, y: 2 },
      { x: 7, y: 8 }
    ]
  }
})

describe('editWorkflow', () => {
  it('begrenzt eine Sammeländerung auf das geöffnete Dokument und prüft die Verweise', () => {
    expect(replaceWorkflow(empty, { ...empty.present, id: 'andere' })).toEqual({
      reason: 'invalidReference',
      id: 'andere'
    })
    expect(replaceWorkflow(connected, { ...connected.present, nodes: [] })).toEqual({
      reason: 'invalidReference',
      id: 'f'
    })
  })
  it('verschiebt mit Anschluss, bewahrt explizite Zuweisung und Einstellungen und stellt den alten Stand wieder her', () => {
    const moved = apply(connected, { kind: 'move', id: 'a', x: 10, y: 15, laneId: 'lane' })
    expect(moved.present.nodes[0]).toEqual({ ...agent.present.nodes[0], x: 10, y: 15, laneId: 'lane' })
    expect(moved.present.flows[0]?.waypoints).toEqual([
      { x: 1, y: 2 },
      { x: 13, y: 18 }
    ])
    expect(moved.present.settings).toEqual({ key: 'value' })
    expect(connected.present.nodes[0]).toMatchObject(box)
    expect(connected.present.flows[0]?.waypoints?.[1]).toEqual({ x: 7, y: 8 })
    const back = apply(moved, { kind: 'undo' })
    expect(back.present).toEqual(connected.present)
    expect(apply(back, { kind: 'redo' })).toEqual(moved)
    expect(apply(back, { kind: 'remove', id: 'f' }).future).toEqual([])
  })
  it('verschiebt eine Bahn und löst die Zuordnung eines Knotens nur auf Wunsch', () => {
    const moved = apply(connected, { kind: 'move', id: 'lane', x: -8, y: 1 })
    expect(moved.present.lanes[0]).toEqual({ ...box, x: -8, y: 1, id: 'lane', suggestedAgentId: 'agent:other' })
    const assigned = apply(moved, { kind: 'move', id: 'a', x: 4, y: 5, laneId: 'lane' })
    const detached = apply(assigned, { kind: 'move', id: 'a', x: 4, y: 5, laneId: null })
    expect(detached.present).toEqual(moved.present)
  })
  it('löst beim Entfernen einer Bahn nur die Zuordnung', () => {
    const moved = apply(connected, { kind: 'move', id: 'a', x: 4, y: 5, laneId: 'lane' })
    expect(apply(moved, { kind: 'remove', id: 'lane' }).present).toEqual({ ...connected.present, lanes: [] })
  })
  it('entfernt mit einem Teilprozess nur dessen Inhalt und betroffene Kanten', () => {
    const sub = apply(connected, { kind: 'addNode', node: { ...box, id: 'sub', kind: 'subprocess' } })
    const inside = apply(sub, { kind: 'addLane', lane: { ...box, id: 'l', parentId: 'sub' } })
    const child = apply(inside, {
      kind: 'addNode',
      node: { ...box, id: 'c', kind: 'human', parentId: 'sub', laneId: 'l' }
    })
    const before = apply(child, { kind: 'connect', flow: { id: 'g', sourceId: 'a', targetId: 'sub' } })
    const removed = apply(before, { kind: 'remove', id: 'sub' })
    expect(removed.present).toEqual(connected.present)
    expect(apply(removed, { kind: 'undo' }).present).toEqual(before.present)
  })
  it('weist ungültige Änderungen ohne Eingriff in den Verlauf zurück', () => {
    expect(editWorkflow(connected, { kind: 'connect', flow: { id: 'f', sourceId: 's', targetId: 'a' } })).toEqual({
      reason: 'duplicateId',
      id: 'f'
    })
    expect(editWorkflow(connected, { kind: 'move', id: 'f', x: 2, y: 3 })).toEqual({
      reason: 'invalidReference',
      id: 'f'
    })
    expect(editWorkflow(empty, { kind: 'remove', id: 'x' })).toEqual({ reason: 'invalidReference', id: 'x' })
    expect(editWorkflow(empty, { kind: 'undo' })).toEqual({ reason: 'emptyHistory' })
    expect(editWorkflow(empty, { kind: 'redo' })).toEqual({ reason: 'emptyHistory' })
  })
})
