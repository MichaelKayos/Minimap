import { describe, expect, it } from 'vitest'
import type { HistoryEntry } from '@src/shared/session'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import type { WorkflowNode } from '@src/shared/workflows/model'
import { proposedValues, withOutputRequest } from '@src/shared/workflows/proposal'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const outputs = [
  { name: 'befunde', type: 'number', required: true },
  { name: 'gruen', type: 'boolean', required: true },
  { name: 'bericht', type: 'file', required: false },
  { name: 'daten', type: 'json', required: false },
  { name: 'fazit', type: 'string', required: false }
]
const node = (settings: Record<string, unknown> = { outputs }): WorkflowNode => ({
  id: 'review',
  kind: 'prompt',
  x: 0,
  y: 0,
  width: 72,
  height: 56,
  settings
})
const says = (role: 'user' | 'assistant', text: string): HistoryEntry => ({ kind: 'message', role, text })
const asks = says('user', withOutputRequest(node(), 'Prüfe', catalogueTexts('de')))
const reply = (values: unknown) => says('assistant', '```minimap-values\n' + JSON.stringify(values) + '\n```')
const read = (...history: HistoryEntry[]) => Object.fromEntries(proposedValues(node(), history))

describe('Bitte um die Ausgaben', () => {
  it.each(['de', 'en'] as const)('hängt die Felder mit ihrem Typ an den Auftrag (%s)', (language) => {
    expectGolden(`workflow/resume.${language}.txt`, catalogueTexts(language)('workflow.resume'))
    expectGolden(`workflow/outputs.${language}.txt`, withOutputRequest(node(), 'Prüfe', catalogueTexts(language)))
  })
  it('lässt einen Auftrag ohne Ausgaben und jede andere Aufgabe unverändert', () => {
    const text = catalogueTexts('de')
    expect(withOutputRequest(node({}), 'Prüfe', text)).toBe('Prüfe')
    expect(withOutputRequest({ ...node(), kind: 'human' }, 'Prüfe', text)).toBe('Prüfe')
  })
})

describe('Vorgeschlagene Werte', () => {
  it('liest jeden erklärten Typ als Text des Eingabefelds', () => {
    const values = { befunde: 0, gruen: false, bericht: 'docs/a.md', daten: { a: 1 }, fazit: 'gut' }
    expect(read(asks, reply(values))).toEqual({
      befunde: '0',
      gruen: 'false',
      bericht: 'docs/a.md',
      daten: '{"a":1}',
      fazit: 'gut'
    })
  })
  it('lässt fehlende, falsch typisierte und nicht erklärte Werte leer', () => {
    expect(read(asks, reply({ befunde: '3', gruen: 'ja', bericht: '../x', fazit: ' ', fremd: 1 }))).toEqual({})
  })
  it('nimmt den letzten Block, auch wenn danach noch Text folgt', () => {
    expect(
      read(asks, reply({ befunde: 1 }), says('user', 'nochmal'), reply({ befunde: 2 }), says('assistant', 'ok'))
    ).toEqual({ befunde: '2' })
  })
  it('nimmt keinen Block eines früheren Auftrags derselben Session', () => {
    expect(read(asks, reply({ befunde: 1 }), asks, says('assistant', 'läuft'))).toEqual({})
  })
  it.each([
    ['ohne Bitte', [reply({ befunde: 1 })]],
    ['mit einem Block des Menschen', [asks, says('user', '```minimap-values\n{"befunde":1}\n```')]],
    ['mit kaputtem JSON', [asks, says('assistant', '```minimap-values\n{befunde\n```')]],
    ['mit einer Liste', [asks, reply([1])]],
    ['mit anderem Block', [asks, says('assistant', '```text\n{"befunde":1}\n```')]]
  ])('schlägt %s nichts vor', (_, history) => {
    expect(read(...history)).toEqual({})
  })
  it('liest einen json-Block, wenn der verlangte fehlt, sonst nie', () => {
    const json = says('assistant', 'Fertig.\n\n```json\n{"fazit":"aus json"}\n```')
    expect(read(asks, json)).toEqual({ fazit: 'aus json' })
    expect(read(asks, reply({ fazit: 'verlangt' }), json)).toEqual({ fazit: 'verlangt' })
  })
})
