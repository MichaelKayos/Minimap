import { describe, expect, it } from 'vitest'
import { withBoard } from '@src/main/ipc/plugins/canvas/library/index-file'
import { hasGroup, withGroupPlace, withNewGroup, withoutGroup } from '@src/main/ipc/plugins/canvas/library/index-groups'

// Ein Index nach einem Git-Abgleich: Produkt › Konzeption › Recherche, dazu Entwicklung.
const index = () => ({
  version: 1,
  zukunft: { bleibt: true },
  boards: {
    'b-plan': { path: 'plan.canvas', group: 'g-konzept', farbe: 'rot' },
    'b-alt': { path: 'alt.canvas', group: 'g-recherche' },
    'b-frei': { path: 'frei.canvas' }
  },
  groups: {
    'g-produkt': { name: 'Produkt' },
    'g-konzept': { name: 'Konzeption', parent: 'g-produkt', notiz: 'x' },
    'g-recherche': { name: 'Recherche', parent: 'g-konzept' },
    'g-dev': { name: 'Entwicklung' }
  }
})

describe('Gruppen im Index der Whiteboards', () => {
  it('legt Gruppen über mehrere Ebenen an und lässt alles andere stehen', () => {
    const top = withNewGroup(index(), { id: 'g-neu', name: '  Design  ' })
    const deep = withNewGroup(index(), { id: 'g-tief', name: 'Quellen', parent: 'g-recherche' })

    expect(top).toMatchObject({ index: { groups: { 'g-neu': { name: 'Design' } }, zukunft: { bleibt: true } } })
    expect(deep).toMatchObject({ index: { groups: { 'g-tief': { name: 'Quellen', parent: 'g-recherche' } } } })
    expect('index' in deep && deep.index['boards']).toEqual(index().boards)
  })

  it('weist leere, doppelte Namen und verschwundene Ziele ab', () => {
    expect(withNewGroup(index(), { id: 'x', name: '  ' })).toEqual({ refused: 'empty' })
    expect(withNewGroup(index(), { id: 'x', name: 'produkt' })).toEqual({ refused: 'taken' })
    expect(withNewGroup(index(), { id: 'x', name: 'Produkt', parent: 'g-dev' })).not.toHaveProperty('refused')
    expect(withNewGroup(index(), { id: 'x', name: 'Neu', parent: 'weg' })).toEqual({ refused: 'gone' })
  })

  it('benennt um und verschiebt, ohne ID, Kinder oder unbekannte Felder zu ändern', () => {
    const moved = withGroupPlace(index(), 'g-konzept', { name: 'Konzept', parent: 'g-dev' })

    expect(moved).toMatchObject({
      index: {
        groups: {
          'g-konzept': { name: 'Konzept', parent: 'g-dev', notiz: 'x' },
          'g-recherche': { name: 'Recherche', parent: 'g-konzept' }
        }
      }
    })
    const top = withGroupPlace(index(), 'g-konzept', { name: 'Konzeption' })
    expect('index' in top && (top.index['groups'] as Record<string, unknown>)['g-konzept']).toEqual({
      name: 'Konzeption',
      notiz: 'x'
    })
  })

  it('schließt die Gruppe selbst und ihre Nachfahren als Ziel aus', () => {
    expect(withGroupPlace(index(), 'g-produkt', { name: 'Produkt', parent: 'g-recherche' })).toEqual({
      refused: 'loop'
    })
    expect(withGroupPlace(index(), 'g-produkt', { name: 'Produkt', parent: 'g-produkt' })).toEqual({
      refused: 'loop'
    })
    expect(withGroupPlace(index(), 'weg', { name: 'X' })).toEqual({ refused: 'gone' })
  })

  it('löst eine Gruppe auf: Kinder rücken zum Elternknoten, Boards bleiben ohne Gruppe erhalten', () => {
    const dissolved = withoutGroup(index(), 'g-konzept')

    expect(dissolved).toEqual({
      index: {
        ...index(),
        boards: {
          'b-alt': { path: 'alt.canvas', group: 'g-recherche' },
          'b-frei': { path: 'frei.canvas' },
          'b-plan': { farbe: 'rot', path: 'plan.canvas' }
        },
        groups: {
          'g-dev': { name: 'Entwicklung' },
          'g-produkt': { name: 'Produkt' },
          'g-recherche': { name: 'Recherche', parent: 'g-produkt' }
        }
      }
    })
    const top = withoutGroup(index(), 'g-produkt')
    expect('index' in top && (top.index['groups'] as Record<string, unknown>)['g-konzept']).toEqual({
      name: 'Konzeption',
      notiz: 'x'
    })
    expect(withoutGroup(index(), 'weg')).toEqual({ refused: 'gone' })
  })

  it('ordnet ein Board zu und nimmt die Zuordnung wieder weg, ohne den Eintrag zu verlieren', () => {
    const assigned = withBoard(index(), { id: 'neu.canvas', path: 'neu.canvas' }, { group: 'g-dev' })
    const cleared = withBoard(index(), { id: 'b-plan', path: 'plan.canvas' }, { group: null })

    expect(assigned['boards']).toMatchObject({ 'neu.canvas': { path: 'neu.canvas', group: 'g-dev' } })
    expect(cleared['boards']).toMatchObject({ 'b-plan': { path: 'plan.canvas', farbe: 'rot' } })
    expect((cleared['boards'] as Record<string, object>)['b-plan']).not.toHaveProperty('group')
    expect(hasGroup(index(), 'g-dev')).toBe(true)
    expect(hasGroup(index(), 'weg')).toBe(false)
  })
})
