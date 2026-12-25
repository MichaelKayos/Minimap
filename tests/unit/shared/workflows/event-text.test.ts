/** Welcher Wert eines Ereignisses in keinen Auftrag darf (workflows/74). */
import { expect, it } from 'vitest'
import { unsafeText } from '@src/shared/workflows/event-text'

type Run = Parameters<typeof unsafeText>[0]

function reasonOf(event: string, field: string, value: unknown) {
  const node = {
    id: 'start',
    kind: 'start',
    settings: { trigger: { kind: 'event', event, inputs: { wert: field } } }
  }
  const definition = { id: 'a', version: 'v1', name: 'A', nodes: [node], lanes: [], flows: [] }
  return unsafeText({ definition, checkpoints: [{ state: { values: { 'start.wert': value } } }] } as unknown as Run)
}

it.each([
  ['pull-requests.label-added', 'label', 'a; id', 'event-text'],
  ['pull-requests.label-added', 'label', 'good first issue', undefined],
  ['pull-requests.label-added', 'branch', 'a;id', 'branch-name'],
  ['pull-requests.label-added', 'branch', 'feature/login', undefined],
  ['ext.demo.done', 'title', '$(id)', 'event-text'],
  ['ext.demo.done', 'title', 'Fertig: Teil 1', undefined],
  ['ext.demo.done', 'title', 'zwei\nZeilen', 'event-text'],
  ['ext.demo.done', 'count', 3, undefined],
  // Gewöhnliche Namen von Ordnern im eigenen Projekt.
  ['files.changed', 'folder', 'src/app/(shop)/[id]', undefined]
])('%s: %s = %j ergibt %s', (event, field, value, reason) => {
  expect(reasonOf(event, field, value)).toBe(reason)
})

it('fragt nur Läufe, die ein Ereignis startet', () => {
  const definition = { id: 'a', version: 'v1', name: 'A', nodes: [], lanes: [], flows: [] }
  expect(unsafeText({ definition, checkpoints: [] } as unknown as Run)).toBeUndefined()
})
