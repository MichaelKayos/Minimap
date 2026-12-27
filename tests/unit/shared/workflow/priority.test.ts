import { describe, expect, it } from 'vitest'
import {
  featureIdList,
  featuresInPriority,
  MAX_PRIORITY_FEATURES,
  ordered,
  priorityOrder,
  type Priority
} from '@src/shared/workflow/priority'
import { feature } from '../../builders'

const ids = (list: readonly { id: string }[]): string[] => list.map(({ id }) => id)
const item = (id: string, title = id) => ({ id, title })

describe('ordered: gelistete zuerst, dann der Rest alphabetisch nach Titel', () => {
  it('folgt der Liste und hängt nicht gelistete alphabetisch nach Titel an', () => {
    const items = [item('c', 'Zebra'), item('a', 'Apfel'), item('b', 'Birne'), item('d', 'Dattel')]
    expect(ids(ordered(items, ['d', 'b']))).toEqual(['d', 'b', 'a', 'c'])
  })

  it('übergeht IDs der Liste, die es nicht gibt, und ändert die Eingabe nicht', () => {
    const items = [item('a', 'A'), item('b', 'B')]
    expect(ids(ordered(items, ['weg', 'b', 'auch-weg']))).toEqual(['b', 'a'])
    expect(ids(items)).toEqual(['a', 'b'])
  })

  it('sortiert Umlaute wie im Alphabet und gleiche Titel nach ID, unabhängig von der Eingabefolge', () => {
    const items = [item('z', 'Zoo'), item('s', 'Später'), item('a2', 'Acker'), item('a1', 'Acker')]
    expect(ids(ordered(items, []))).toEqual(['a1', 'a2', 's', 'z'])
    expect(ids(ordered([...items].reverse(), []))).toEqual(['a1', 'a2', 's', 'z'])
  })
})

describe('featuresInPriority: die Features eines Epics oder ohne Epic', () => {
  const priority: Priority = {
    epics: [
      { id: 'welt', features: ['karte', 'dorf', 'acker'] },
      { id: 'farm', features: ['tiere'] }
    ],
    looseFeatures: ['notizen', 'karte']
  }
  const features = [
    feature({ id: 'dorf', title: 'Dorf', epic: 'welt' }),
    feature({ id: 'karte', title: 'Karte', epic: 'welt' }),
    feature({ id: 'wege', title: 'Wege', epic: 'welt' }),
    // Steht noch in der Liste von „welt“, gehört aber inzwischen zu „farm“.
    feature({ id: 'acker', title: 'Acker', epic: 'farm' }),
    feature({ id: 'tiere', title: 'Tiere', epic: 'farm' }),
    feature({ id: 'ideen', title: 'Ideen' }),
    feature({ id: 'notizen', title: 'Notizen' })
  ]

  it('ordnet die Features eines Epics nach seiner Liste, nicht gelistete dahinter', () => {
    expect(ids(featuresInPriority(features, 'welt', priority))).toEqual(['karte', 'dorf', 'wege'])
  })

  it('setzt ein Feature, das sein Epic gewechselt hat, ans Ende seines neuen Epics; die alte Liste zählt nicht', () => {
    expect(ids(featuresInPriority(features, 'farm', priority))).toEqual(['tiere', 'acker'])
  })

  it('ordnet Features ohne Epic nach looseFeatures; eine dort gelistete ID mit Epic zählt nicht', () => {
    expect(ids(featuresInPriority(features, '', priority))).toEqual(['notizen', 'ideen'])
  })

  it('ordnet ein Epic ohne Eintrag alphabetisch nach Titel', () => {
    const fremd = [
      feature({ id: 'z', title: 'Zelt', epic: 'fremd' }),
      feature({ id: 'b', title: 'Boot', epic: 'fremd' })
    ]
    expect(ids(featuresInPriority(fremd, 'fremd', priority))).toEqual(['b', 'z'])
  })
})

describe('priorityOrder: alle Features in der Folge des Feature Backlogs', () => {
  it('nimmt die Epics in ihrer Reihenfolge, dann die nicht eingetragenen nach ID, dann die ohne Epic', () => {
    const priority: Priority = {
      epics: [
        { id: 'welt', features: ['wege'] },
        { id: 'farm', features: [] },
        { id: 'leer', features: ['gibt-es-nicht'] }
      ],
      looseFeatures: ['notizen']
    }
    const features = [
      feature({ id: 'ideen', title: 'Ideen' }),
      feature({ id: 'portale', title: 'Portale', epic: 'zoo' }),
      feature({ id: 'boot', title: 'Boot', epic: 'anker' }),
      feature({ id: 'tiere', title: 'Tiere', epic: 'farm' }),
      feature({ id: 'dorf', title: 'Dorf', epic: 'welt' }),
      feature({ id: 'wege', title: 'Wege', epic: 'welt' }),
      feature({ id: 'notizen', title: 'Notizen' })
    ]
    expect(ids(priorityOrder(features, priority))).toEqual([
      'wege',
      'dorf',
      'tiere',
      'boot',
      'portale',
      'notizen',
      'ideen'
    ])
  })

  it('ohne Epics und Listen: alle Features alphabetisch nach Titel', () => {
    const features = [feature({ id: 'b', title: 'Beta' }), feature({ id: 'a', title: 'Alpha' })]
    expect(ids(priorityOrder(features, { epics: [], looseFeatures: [] }))).toEqual(['a', 'b'])
  })
})

describe('featureIdList: eine Liste von Feature-IDs aus der Datei', () => {
  it('behält gültige IDs in ihrer Reihenfolge und lässt ungültige und doppelte weg', () => {
    const raw = ['welt', '', 7, null, { id: 'x' }, 'f'.repeat(201), 'f'.repeat(200), 'welt', 'farm']
    expect(featureIdList(raw)).toEqual(['welt', 'f'.repeat(200), 'farm'])
  })

  it('ist ohne Liste leer und hat höchstens MAX_PRIORITY_FEATURES Einträge', () => {
    expect(featureIdList(undefined)).toEqual([])
    expect(featureIdList('welt')).toEqual([])
    const many = Array.from({ length: MAX_PRIORITY_FEATURES + 5 }, (_, index) => `f${index}`)
    expect(featureIdList(many)).toHaveLength(MAX_PRIORITY_FEATURES)
  })
})
