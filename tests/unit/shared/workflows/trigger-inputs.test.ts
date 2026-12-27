import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { readBpmn, writeBpmn } from '@src/shared/workflows/bpmn'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { portable } from '@src/shared/workflows/portable'
import type { WorkflowField } from '@src/shared/workflows/settings'
import { fittingPayload } from '@src/shared/workflows/trigger-inputs'
import { triggerOf, triggerSchema, waitSchema } from '@src/shared/workflows/triggers'
import { validateWorkflow } from '@src/shared/workflows/validation'

const box = { x: 0, y: 0, width: 20, height: 30 }
const text = (name: string): WorkflowField => ({ name, type: 'string', required: true })
function workflow(event: string, inputs: Record<string, string>, startFields: WorkflowField[]): WorkflowDefinition {
  return {
    id: 'demo',
    name: 'Demo',
    settings: { startFields },
    nodes: [
      { ...box, id: 'start', kind: 'start', settings: { trigger: { kind: 'event', event, inputs } } },
      { ...box, id: 'end', kind: 'end' }
    ],
    lanes: [],
    flows: [{ id: 'flow', sourceId: 'start', targetId: 'end' }]
  }
}
const finding = { elementId: 'start', code: 'triggerInputs', severity: 'error' }

describe('Daten des Ereignisses als Eingaben (workflows/72)', () => {
  it.each([
    ['pull-requests.label-added', { number: 'number', branch: 'branch', label: 'label' }],
    ['pull-requests.checks-finished', { result: 'result' }],
    ['ticket.moved', { ticket: 'ticket', column: 'to' }],
    ['ext.acme.done', { item: 'whatever' }]
  ])('„Prüfen“ nimmt passende Felder von %s', (event, inputs) => {
    const result = validateWorkflow(workflow(event, inputs, Object.keys(inputs).map(text)))
    expect(result).toEqual({ findings: [], canPublish: true, canStart: true })
  })

  it.each<[string, string, Record<string, string>, WorkflowField[]]>([
    ['ein fehlendes Startfeld', 'ticket.moved', { gone: 'ticket' }, []],
    ['ein fehlendes Startfeld bei ext.*', 'ext.acme.done', { gone: 'item' }, []],
    ['ein fehlendes Nutzlastfeld', 'ticket.moved', { a: 'column' }, [text('a')]],
    ['ein geerbtes Feld', 'ticket.moved', { a: 'constructor' }, [text('a')]],
    ['die Nummer als Zahl', 'pull-requests.merged', { a: 'number' }, [{ name: 'a', type: 'number' }]],
    ['Text für ein Wahrheitsfeld', 'ticket.moved', { a: 'to' }, [{ name: 'a', type: 'boolean' }]],
    ['ein vertrauliches Startfeld', 'ticket.moved', { a: 'to' }, [{ name: 'a', type: 'string', secret: true }]],
    ['eine Pflichteingabe aus einem Feld, das fehlen kann', 'workflow.run-ended', { a: 'limit' }, [text('a')]]
  ])('„Prüfen“ meldet %s', (_, event, inputs, fields) => {
    const result = validateWorkflow(workflow(event, inputs, fields))
    expect(result.findings).toEqual([finding])
    expect(result.canPublish).toBe(false)
  })

  it('bietet je Startfeld nur passende Felder an', () => {
    expect(fittingPayload('pull-requests.label-added', text('a'))).toEqual([
      'environment',
      'number',
      'branch',
      'base',
      'commit',
      'label'
    ])
    expect(fittingPayload('pull-requests.label-added', { name: 'a', type: 'number' })).toEqual([])
    expect(fittingPayload('workflow.run-ended', text('a'))).toEqual(['run', 'outcome'])
    expect(fittingPayload('workflow.run-ended', { ...text('a'), default: 'x' })).toContain('limit')
    expect(fittingPayload('ext.acme.done', text('a'))).toEqual([])
  })

  it('hat nur der Startauslöser, nicht das Warten, und nur in gültiger Form', () => {
    const event = { kind: 'event', event: 'ticket.moved', inputs: { a: 'to' } }
    expect(v.is(triggerSchema, event)).toBe(true)
    expect(v.is(waitSchema, event)).toBe(false)
    expect(v.is(triggerSchema, { ...event, inputs: { 'a b': 'to' } })).toBe(false)
    expect(v.is(triggerSchema, { ...event, inputs: { a: 'payload.to' } })).toBe(false)
    expect(v.is(triggerSchema, { ...event, inputs: { a: 1 } })).toBe(false)
  })

  it('übersteht BPMN und den Austausch unverändert', () => {
    const doc = workflow('pull-requests.merged', { number: 'number' }, [text('number')])
    const written = writeBpmn(doc)
    if ('reason' in written) throw new Error(written.reason)
    const read = readBpmn(written.text)
    if ('reason' in read) throw new Error(read.reason)
    const expected = { kind: 'event', event: 'pull-requests.merged', inputs: { number: 'number' } }
    expect(triggerOf(read.definition)).toEqual(expected)
    const exchanged = portable(read.definition)
    expect(exchanged && triggerOf(exchanged)).toEqual(expected)
  })
})
