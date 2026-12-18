import { describe, it, expect } from 'vitest'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import {
  fieldSources,
  previewPrompt,
  exampleValue,
  applySettings,
  previousServices,
  validRows
} from '@src/renderer/src/workflows/forms'

const doc: WorkflowDefinition = {
  id: 'w',
  name: 'Plan',
  nodes: [
    { id: 'p', kind: 'prompt', x: 0, y: 0, width: 140, height: 80, settings: { model: 'base', future: { x: 1 } } },
    {
      id: 'r',
      kind: 'human',
      x: 200,
      y: 0,
      width: 140,
      height: 80,
      settings: { outputs: [{ name: 'ok', type: 'boolean' }] }
    }
  ],
  lanes: [],
  flows: [],
  settings: {
    startFields: [
      { name: 'feature', type: 'string', required: true },
      { name: 'token', type: 'string', default: 'VERTRAULICH', secret: true }
    ],
    variables: [{ name: 'n', type: 'number' }]
  }
}
describe('Formulare und Vorschau im Inspektor', () => {
  it('bietet Startfelder, Variablen und fremde Ausgaben als Quellen an', () => {
    const sources = fieldSources(doc, 'p')
    expect(sources.map((s) => s.key)).toEqual(['start.feature', 'vars.n', 'r.ok'])
    const examples = new Map([
      ['start.feature', 'Board'],
      ['vars.n', '2'],
      ['r.ok', 'false']
    ])
    expect(previewPrompt('**{{ start.feature }}** {{vars.n}} {{r.ok}}', sources, examples)).toEqual({
      text: '**Board** 2 false'
    })
    expect(previewPrompt('{{start.token}}', sources, examples)).toEqual({ reason: 'unknown' })
    expect(previewPrompt('{{vars.n}}', sources, new Map([['vars.n', 'NaN']]))).toEqual({ reason: 'invalid' })
    expect(previewPrompt('{{oops', sources, examples)).toEqual({ reason: 'syntax' })
  })
  it('prüft Typen, Projektpfade und doppelte Namen', () => {
    expect(exampleValue('file', '../extern')).toBeUndefined()
    expect(exampleValue('file', 'src/datei.md')).toBe('src/datei.md')
    expect(exampleValue('json', '{')).toBeUndefined()
    expect(exampleValue('number', '0')).toBe(0)
    expect(exampleValue('boolean', 'false')).toBe(false)
    const field = { name: 'a', type: 'string' } as const
    expect(validRows([field, field])).toBe(false)
    expect(validRows([field])).toBe(true)
  })
  it('bewahrt unbekannte Einstellungen und kann lokale Abweichungen entfernen', () => {
    const changed = applySettings(doc, 'p', { model: undefined, prompt: 'neu' })
    expect(changed.nodes[0]?.settings).toEqual({ prompt: 'neu', future: { x: 1 } })
    expect(doc.nodes[0]?.settings?.['model']).toBe('base')
    expect(applySettings(doc, 'weg', { prompt: 'x' })).toBe(doc)
  })
})

describe('previousServices: Ziele der Rücknahme (infrastructure/27)', () => {
  it('die anderen Dienste des Ablaufs mit Namen, ohne Namen mit ID', () => {
    const box = { x: 0, y: 0, width: 140, height: 80 }
    const services: WorkflowDefinition = {
      ...doc,
      nodes: [
        { id: 'a', kind: 'service', name: 'Bauen', ...box },
        { id: 'b', kind: 'service', ...box },
        { id: 'c', kind: 'prompt', ...box }
      ]
    }
    expect(previousServices(services, services.nodes[0]!)).toEqual([{ id: 'b', title: 'b' }])
    expect(previousServices(services, services.nodes[2]!)).toEqual([
      { id: 'a', title: 'Bauen' },
      { id: 'b', title: 'b' }
    ])
  })
})
