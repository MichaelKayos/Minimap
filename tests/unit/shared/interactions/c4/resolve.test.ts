// Ticket 49: alle sieben Sichten aus einem Modell auflösen, Ebenen verknüpfen und das Modell als JSON
// tragen, ohne dass IDs oder die Schrittfolge des Ablaufs sich ändern.
import { describe, expect, it } from 'vitest'
import { C4_VIEW_KINDS } from '@src/shared/interactions/c4/model'
import { c4ModelJson, readC4Model, readC4ModelJson } from '@src/shared/interactions/c4/read'
import { resolveC4View } from '@src/shared/interactions/c4/resolve'
import { changed, exampleModel } from './c4.testutil'

const ids = (rows: readonly { id: string }[]) => rows.map((row) => row.id)

describe('C4-Sichten auflösen', () => {
  it('löst alle vier Ebenen und drei ergänzenden Sichten aus einem Modell auf', () => {
    const model = exampleModel()
    const kinds = model.views.map((view) => resolveC4View(model, view.id)?.view.kind)
    expect(kinds).toEqual([...C4_VIEW_KINDS])
  })

  it('nennt Mitglieder, Grenze und Verbindungen der Containersicht', () => {
    const resolved = resolveC4View(exampleModel(), 'container')
    expect(resolved?.scope?.id).toBe('mini')
    expect(resolved?.elements.map(({ element, boundary }) => [element.id, boundary?.id])).toEqual([
      ['user', undefined],
      ['chat', 'mini'],
      ['main', 'mini'],
      ['cli', undefined]
    ])
    expect(resolved?.links.map(({ relation, step }) => [relation.id, step])).toEqual([
      ['types', undefined],
      ['ipc', undefined],
      ['pass', undefined]
    ])
  })

  it('verknüpft Kontext, Container, Komponenten und Code in beide Richtungen', () => {
    const model = exampleModel()
    const zoom = (id: string) => {
      const resolved = resolveC4View(model, id)
      return [resolved?.parentViews, resolved?.childViews]
    }
    expect(zoom('context')).toEqual([[], ['container']])
    expect(zoom('container')).toEqual([['context'], ['component']])
    expect(zoom('component')).toEqual([['container'], ['code']])
    expect(zoom('code')).toEqual([['component'], []])
    expect(zoom('landscape')).toEqual([[], []])
  })

  it('löst Instanzen im Deployment zu bestehenden Systemen und Containern auf', () => {
    const resolved = resolveC4View(exampleModel(), 'deployment')
    expect(resolved?.view.environment).toBe('Lokal')
    expect(
      resolved?.elements.map(({ element, boundary, instanceOf }) => [element.id, boundary?.id, instanceOf?.id])
    ).toEqual([
      ['ui1', 'runtime', 'chat'],
      ['host1', 'runtime', 'main'],
      ['claude1', 'host', 'cli']
    ])
  })

  it('nummeriert die Schritte des Ablaufs und wiederholt eine Beziehung als eigenen Schritt', () => {
    const read = readC4Model(changed([{ pointer: '/views/5/links/-', value: 'invoke' }]))
    if ('reason' in read) throw new Error(read.rule)
    const resolved = resolveC4View(read.model, 'dynamic')
    expect(resolved?.links.map(({ relation, step }) => [step, relation.id])).toEqual([
      [1, 'invoke'],
      [2, 'bind'],
      [3, 'deliver'],
      [4, 'write'],
      [5, 'invoke']
    ])
  })

  it('kennt keine Sicht außerhalb des Modells', () => {
    expect(resolveC4View(exampleModel(), 'missing')).toBeUndefined()
  })
})

describe('C4-Modell als JSON', () => {
  it('behält im Roundtrip stabile IDs und die Reihenfolge dynamischer Schritte', () => {
    const read = readC4Model(
      changed([
        { pointer: '/views/5/links', value: ['write', 'invoke', 'bind', 'invoke', 'deliver'] },
        { pointer: '/elements/1/label', value: 'Minimap (umbenannt)' }
      ])
    )
    if ('reason' in read) throw new Error(read.rule)
    const again = readC4ModelJson(c4ModelJson(read.model))
    if ('reason' in again) throw new Error(again.rule)
    expect(again.model).toEqual(read.model)
    expect(ids(again.model.elements)).toEqual(ids(read.model.elements))
    expect(ids(again.model.relations)).toEqual(ids(read.model.relations))
    expect(again.model.views.find((view) => view.id === 'dynamic')?.links).toEqual([
      'write',
      'invoke',
      'bind',
      'invoke',
      'deliver'
    ])
    expect(c4ModelJson(again.model)).toBe(c4ModelJson(read.model))
  })

  it('weist Text ab, der kein JSON ist', () => {
    expect(readC4ModelJson('{"title":')).toEqual({ reason: 'invalid_input', path: '', rule: 'form' })
  })

  it('prüft auch beim Lesen aus JSON die Fachregeln', () => {
    const text = JSON.stringify(changed([{ pointer: '/views/1/scope', value: 'chat' }]))
    expect(readC4ModelJson(text)).toEqual({ reason: 'invalid_input', path: '/views/1/scope', rule: 'wrong_scope' })
  })
})
