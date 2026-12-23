// Ticket 60: Was der Rahmen an einer eigenen Komponente zeigt, bevor der Nutzer bestätigt: Vorschau als Wörter und
// die technische Nutzlast {componentId, version, values}, dieselbe Rechnung wie im Host. Dazu der Katalog „Komponenten“
// mit Versionswahl, Feldern, Aufruf und Antwortform (Q95: Herkunft „Eigene“).
import fixture from '@fixtures/agent-driven-interactions/quick/component.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { composePreviewOf, hasDraft } from '@src/renderer/src/interactions/compose-view'
import { componentView } from '@src/renderer/src/interactions/component-rows'
import { technicalOf } from '@src/renderer/src/interactions/frame-words'
import { interactions as words } from '@src/shared/i18n/de/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { componentType } from '@src/shared/interactions/quick/component'
import { sid } from '@tests/fakes/session-id'

const content = v.parse(componentType.content, fixture.example.content)
const frame = componentType.frame!(content)!
const item: FrameItem = {
  interactionId: 'i60',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'component',
  question: frame.question,
  compose: frame.compose!,
  component: frame.component!
}
const filled = { decision: 'hold', reason: ' Der Migrationstest fehlt. ', todo: '', cost: '0', areas: [] }

describe('eigene Komponente im Rahmen (Ticket 60)', () => {
  it('sperrt das Senden ohne Pflichtfeld und mit einem Text, der keine Zahl ist', () => {
    expect(hasDraft(item)).toBe(false)
    expect(hasDraft({ ...item, values: { decision: 'hold' } })).toBe(false)
    expect(hasDraft({ ...item, values: { ...filled, cost: 'viel' } })).toBe(false)
    expect(hasDraft({ ...item, values: filled })).toBe(true)
  })

  it('zeigt vor dem Senden die gewählten Werte und genau die Nutzlast, die der Host sendet', () => {
    const preview = composePreviewOf({ ...item, values: filled }, words)
    expect(preview).toBe(
      'Wie sollen wir fortfahren?: Noch warten · Wichtigster Grund: Der Migrationstest fehlt. · Mehrkosten in Euro: 0'
    )
    const technical = JSON.parse(technicalOf({ ...item, values: filled }) ?? '{}')
    expect(technical).toEqual({
      kind: 'answer',
      version: 1,
      payload: {
        componentId: 'release.check',
        version: 1,
        values: { decision: 'hold', reason: 'Der Migrationstest fehlt.', cost: 0 }
      }
    })
    expect(technical.payload).toEqual(componentType.answer(content, { values: filled }))
  })
})

describe('eigene Komponenten im Katalog (Ticket 60)', () => {
  const second = {
    ...content.definition,
    version: 2,
    title: 'Release-Check mit Termin',
    fields: [content.definition.fields[0]!]
  }
  const component = {
    id: 'release.check',
    title: 'Release-Check mit Termin',
    definitions: [content.definition, second]
  }

  it('zeigt ohne Wahl die neueste Version und jede frühere zur Wahl, mit Herkunft als Wort', () => {
    const view = componentView(component, undefined, words)
    expect(view).toMatchObject({ origin: 'Eigene', versions: [1, 2], version: 2, title: 'Release-Check mit Termin' })
    expect(view?.fields).toEqual([
      { id: 'decision', label: 'Wie sollen wir fortfahren?', kind: 'Auswahl', need: 'Pflicht' }
    ])
  })

  it('zeigt für die gewählte Version Felder, Aufruf und Antwortform', () => {
    const view = componentView(component, 1, words)
    expect(view?.fields.map((field) => [field.id, field.kind, field.need])).toEqual([
      ['decision', 'Auswahl', 'Pflicht'],
      ['reason', 'Text', 'Pflicht'],
      ['todo', 'Notizen', 'Optional'],
      ['cost', 'Zahl', 'Optional'],
      ['areas', 'Mehrfachauswahl', 'Optional']
    ])
    expect(JSON.parse(view?.call ?? '{}')).toEqual({
      name: 'create_interaction',
      arguments: {
        requestKey: 'release.check-1',
        content: { type: 'component', componentId: 'release.check', version: 1, inputs: { subject: '…' } }
      }
    })
    expect(JSON.parse(view?.answer ?? '{}')).toEqual({
      componentId: 'release.check',
      version: 1,
      values: { decision: 'pilot', reason: '…', todo: '…', cost: 0, areas: ['import'] }
    })
  })
})
