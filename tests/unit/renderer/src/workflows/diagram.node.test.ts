import { describe, it, expect } from 'vitest'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { editWorkflow } from '@src/shared/workflows/edit'
import { addElement, copyElements, moveElements, pasteElements, changeFlow } from '@src/renderer/src/workflows/diagram'

import { arrange } from '@src/renderer/src/workflows/layout'
const blank: WorkflowDefinition = { id: 'p', name: 'Beispiel', nodes: [], flows: [], lanes: [] }
const at = { x: 0, y: 0 }
const start = addElement(blank, 'start', at, undefined)
const next = addElement(start, 'agent', { x: 220, y: 0 }, undefined, start.nodes[0]!.id)
const lane = addElement(next, 'lane', at, undefined)

describe('Bearbeiten im Workflow-Modus', () => {
  it('legt nur mit Kontext eine Folge an und erhält die Agentenzuweisung beim Verschieben', () => {
    const task = next.nodes[1]!
    const assigned = { ...lane, nodes: [next.nodes[0]!, { ...task, agentId: 'agent:pruefer' }] }
    const moved = moveElements(assigned, [task.id], -300, 34)
    expect(moved.nodes[1]).toMatchObject({ x: -80, y: 34, agentId: 'agent:pruefer' })
    expect(moved.flows).toEqual(next.flows)
    expect(changeFlow(next, next.flows[0]!.id, { targetId: next.nodes[0]!.id })).toBe(next)
  })
  it('ordnet parallele Ziele getrennt an und terminiert auch bei Schleifen', () => {
    const fork = addElement(next, 'human', at, undefined, start.nodes[0]!.id)
    const cycle = {
      ...fork,
      flows: [...fork.flows, { id: 'loop', sourceId: fork.nodes[1]!.id, targetId: fork.nodes[0]!.id }]
    }
    const result = arrange(cycle, undefined)
    expect(result.nodes[1]!.y).not.toBe(result.nodes[2]!.y)
    expect(result.flows).toEqual(cycle.flows)
  })
  it('kopiert einen Teilprozess mit inneren Kanten, lokalem Verlauf und neuen IDs', () => {
    const sub = addElement(blank, 'subprocess', at, undefined)
    const parent = sub.nodes[0]!.id
    const nested = addElement(sub, 'start', at, parent)
    const doc = addElement(nested, 'end', at, parent, nested.nodes[1]!.id)
    const copied = copyElements(doc, [parent])
    const pasted = pasteElements(doc, copied, undefined)
    expect(pasted.nodes).toHaveLength(6)
    expect(pasted.nodes[4]!.parentId).toBe(pasted.nodes[3]!.id)
    expect(pasted.flows[1]).toMatchObject({ sourceId: pasted.nodes[4]!.id, targetId: pasted.nodes[5]!.id })
    const other = { ...blank, id: 'q' }
    expect(pasteElements(other, copied, undefined)).toBe(other)
    const undo = editWorkflow({ past: [doc], present: pasted, future: [] }, { kind: 'undo' })
    expect(undo).toMatchObject({ present: doc })
  })
})
