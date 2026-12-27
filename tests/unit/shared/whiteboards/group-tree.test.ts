import { describe, expect, it } from 'vitest'
import { directCounts, groupPathText, groupTree, nameTaken, parentChoices } from '@src/shared/whiteboards/group-tree'

const groups = [
  { id: 'g-produkt', name: 'Produkt' },
  { id: 'g-konzept', name: 'Konzeption', parent: 'g-produkt' },
  { id: 'g-recherche', name: 'Recherche', parent: 'g-konzept' },
  { id: 'g-dev', name: 'Entwicklung' }
]

describe('Gruppenbaum der Whiteboards', () => {
  it('ordnet Kinder nach Name und zeigt den vollständigen Pfad', () => {
    const tree = groupTree(groups)

    expect(tree.children().map((group) => group.name)).toEqual(['Entwicklung', 'Produkt'])
    expect(tree.children('g-produkt').map((group) => group.id)).toEqual(['g-konzept'])
    expect(groupPathText(tree, 'g-recherche')).toBe('Produkt / Konzeption / Recherche')
    expect(tree.path('fehlt')).toEqual([])
  })

  it('stellt Gruppen mit fehlendem Elternknoten oder im Kreis auf die oberste Ebene', () => {
    const tree = groupTree([
      { id: 'a', name: 'A', parent: 'b' },
      { id: 'b', name: 'B', parent: 'a' },
      { id: 'c', name: 'C', parent: 'a' },
      { id: 'd', name: 'D', parent: 'weg' },
      { id: 'e', name: 'E', parent: 'e' }
    ])

    expect(tree.children().map((group) => group.id)).toEqual(['a', 'b', 'd', 'e'])
    expect(tree.parentOf('c')).toBe('a')
    expect(groupPathText(tree, 'c')).toBe('A / C')
    expect([...tree.subtree('a')].sort()).toEqual(['a', 'c'])
  })

  it('schließt die Gruppe und ihre Nachfahren als Ziel beim Verschieben aus', () => {
    const tree = groupTree(groups)

    expect(parentChoices(tree, groups, 'g-konzept')).toEqual([
      { id: 'g-dev', path: 'Entwicklung' },
      { id: 'g-produkt', path: 'Produkt' }
    ])
    expect(parentChoices(tree, groups).map((choice) => choice.path)).toEqual([
      'Entwicklung',
      'Produkt',
      'Produkt / Konzeption',
      'Produkt / Konzeption / Recherche'
    ])
  })

  it('verbietet gleiche Namen nur unter demselben Elternknoten', () => {
    const tree = groupTree(groups)

    expect(nameTaken(tree, ' produkt ', undefined)).toBe(true)
    expect(nameTaken(tree, 'Produkt', 'g-dev')).toBe(false)
    expect(nameTaken(tree, 'Produkt', undefined, 'g-produkt')).toBe(false)
  })

  it('zählt nur direkt zugeordnete, aktive Boards', () => {
    const counts = directCounts([
      { archived: false, group: 'g-konzept' },
      { archived: false, group: 'g-konzept' },
      { archived: true, group: 'g-konzept' },
      { archived: false, group: 'g-recherche' },
      { archived: false }
    ])

    expect(Object.fromEntries(counts)).toEqual({ 'g-konzept': 2, 'g-recherche': 1 })
  })
})
