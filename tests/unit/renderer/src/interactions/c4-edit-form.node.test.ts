// Ticket 51: Die Formulare des C4-Editors als reine Daten. Leere optionale Felder fallen weg, Pflichtfelder bleiben für
// die Modellprüfung; die Schrittliste ordnet nach Stelle, auch bei einer wiederholten Beziehung.
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  elementDraftOf,
  elementEditOf,
  movedStep,
  relationDraftOf,
  relationEditOf,
  toggledMember,
  viewDraftOf,
  viewEditOf,
  withStep
} from '@src/renderer/src/interactions/c4-edit-form'
import { c4ModelSchema } from '@src/shared/interactions/c4/model'

describe('Formulare des C4-Editors', () => {
  it('macht aus dem Entwurf eines Elements eine Änderung ohne leere optionale Felder', () => {
    const draft = { ...elementDraftOf(), id: ' web ', kind: 'container' as const, label: 'Web ', description: 'UI' }
    expect(elementEditOf({ ...draft, technology: 'Vue', parent: 'app' })).toEqual({
      op: 'element',
      element: { id: 'web', kind: 'container', label: 'Web', description: 'UI', technology: 'Vue', parent: 'app' }
    })
  })

  it('behält ein leeres Pflichtfeld, damit die Prüfung die Stelle nennt', () => {
    expect(relationEditOf({ id: 'r', from: 'a', to: 'b', label: ' ', protocol: 'IPC', source: '' })).toMatchObject({
      relation: { label: '' }
    })
  })

  it('übernimmt eine Sicht mit Geltungsbereich und ohne leere Umgebung', () => {
    const draft = { ...viewDraftOf(), id: 'v', title: 'Kontext', scope: 'app', members: ['app'] }
    expect(viewEditOf(draft)).toEqual({
      op: 'view',
      view: { id: 'v', kind: 'context', title: 'Kontext', scope: 'app', members: ['app'], links: [] }
    })
  })

  it('verschiebt Schritte nach Stelle und lässt Verschiebungen außerhalb der Liste', () => {
    expect(movedStep(['a', 'b', 'a'], 2, 0)).toEqual(['a', 'a', 'b'])
    expect(movedStep(['a', 'b'], 0, 1)).toEqual(['b', 'a'])
    expect(movedStep(['a', 'b'], 1, 2)).toEqual(['a', 'b'])
  })

  it('nimmt beim Anfügen die Enden der Beziehung in die Sicht auf', () => {
    const draft = { ...viewDraftOf(), members: ['a'] }
    const relation = { id: 'r', from: 'a', to: 'b', label: 'ruft', protocol: 'IPC' }
    expect(withStep(draft, relation)).toMatchObject({ members: ['a', 'b'], links: ['r'] })
    expect(toggledMember(toggledMember(draft, 'c'), 'a').members).toEqual(['c'])
  })

  it('füllt den Entwurf einer Beziehung aus ihr, sonst mit dem ersten Element als beiden Enden', () => {
    const model = v.parse(c4ModelSchema, c4.model)
    const relation = model.relations[0]!
    expect(relationDraftOf(relation, model)).toEqual(relation)
    expect(relationEditOf(relationDraftOf(relation, model))).toEqual({ op: 'relation', relation })
    expect(relationDraftOf(undefined, model)).toEqual({
      id: '',
      from: 'user',
      to: 'user',
      label: '',
      protocol: '',
      source: ''
    })
    expect(relationDraftOf()).toEqual({ id: '', from: '', to: '', label: '', protocol: '', source: '' })
  })
})
