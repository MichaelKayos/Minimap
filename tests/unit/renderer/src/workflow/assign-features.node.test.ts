import { describe, expect, it } from 'vitest'
import {
  afterCheck,
  assignArrowTarget,
  assignGroups,
  groupOpen,
  matchesAssign,
  shownInGroup,
  toggledGroups
} from '@src/renderer/src/workflow/assign-features'
import {
  epicChanged,
  epicChoiceReady,
  epicOptions,
  featureCountOf,
  NEW_EPIC,
  noEpicChoice,
  usableEpic
} from '@src/renderer/src/workflow/epic-field'
import { gameEpics, gameFeatures } from '../../../game-repo.testutil'

describe('assignGroups: „Ohne Epic“ zuerst, danach je anderes Epic (Entscheidung 21)', () => {
  const groups = assignGroups(gameFeatures, gameEpics, 'welt', 'Ohne Epic')

  it('beginnt mit „Ohne Epic“, nach Titel sortiert', () => {
    expect(groups[0]).toMatchObject({ epic: '', title: 'Ohne Epic' })
    expect(groups[0]!.features.map(({ id }) => id)).toEqual(['ideen', 'notizen'])
  })

  it('führt danach die Epics in ihrer Reihenfolge und zuletzt die nicht eingetragenen, ohne das Ziel und ohne leere Epics', () => {
    expect(groups.map(({ epic }) => epic)).toEqual([
      '',
      'farm',
      'figuren',
      'steuerung',
      'darstellung',
      'werkzeuge',
      'aussenwelt'
    ])
    expect(groups.find(({ epic }) => epic === 'aussenwelt')).toMatchObject({ title: 'aussenwelt' })
    expect(groups.find(({ epic }) => epic === 'steuerung')!.features.map(({ id }) => id)).toEqual([
      'gamepad',
      'tastatur',
      'zuschauer'
    ])
  })

  it('lässt „Ohne Epic“ weg, wenn jedes Feature in einem Epic liegt', () => {
    const only = assignGroups(
      gameFeatures.filter((one) => one.epic),
      gameEpics,
      'welt',
      'Ohne Epic'
    )
    expect(only[0]!.epic).toBe('farm')
  })
})

describe('Suche im Dialog', () => {
  const [loose, farm] = assignGroups(gameFeatures, gameEpics, 'welt', 'Ohne Epic') as [
    ReturnType<typeof assignGroups>[number],
    ReturnType<typeof assignGroups>[number]
  ]

  it('findet über Titel, Ordner und den Namen des Epics, ohne Groß- und Kleinschreibung', () => {
    const acker = farm.features.find(({ id }) => id === 'acker')!
    expect(matchesAssign(acker, farm.title, 'ACK')).toBe(true)
    expect(matchesAssign(acker, farm.title, 'wirtschaft')).toBe(true)
    expect(matchesAssign(acker, farm.title, 'kamera')).toBe(false)
    expect(matchesAssign(acker, farm.title, '  ')).toBe(true)
  })

  it('lässt Gewähltes sichtbar, auch wenn es nicht passt', () => {
    expect(shownInGroup(farm, 'tiere', new Set()).map(({ id }) => id)).toEqual(['tiere'])
    expect(shownInGroup(farm, 'tiere', new Set(['ernte'])).map(({ id }) => id)).toEqual(['ernte', 'tiere'])
    expect(shownInGroup(loose, 'tiere', new Set())).toEqual([])
  })

  it('öffnet „Ohne Epic“ immer, andere Gruppen bei einer Suche oder wenn es kein „Ohne Epic“ gibt', () => {
    const closed = { hasLoose: true, searching: false, opened: new Set<string>() }
    expect(groupOpen(loose, closed)).toBe(true)
    expect(groupOpen(farm, closed)).toBe(false)
    expect(groupOpen(farm, { ...closed, searching: true })).toBe(true)
    expect(groupOpen(farm, { ...closed, hasLoose: false })).toBe(true)
    expect(groupOpen(farm, { ...closed, opened: new Set(['farm']) })).toBe(true)
  })
})

describe('Auf- und Zuklappen, Haken und Pfeiltasten (infrastructure/27)', () => {
  const farm = { epic: 'farm' }
  const loose = { epic: '' }

  it('merkt, welche Gruppe der Nutzer auf- oder zuklappt; nicht während einer Suche und nicht „Ohne Epic“', () => {
    expect(toggledGroups(new Set(), farm, true, false)).toEqual(new Set(['farm']))
    expect(toggledGroups(new Set(['farm', 'welt']), farm, false, false)).toEqual(new Set(['welt']))
    expect(toggledGroups(new Set(), farm, true, true)).toBeUndefined()
    expect(toggledGroups(new Set(), loose, false, false)).toBeUndefined()
  })

  it('hält die Gruppe eines Hakens offen; ein entfernter Haken klappt nichts zu', () => {
    const none = { checked: new Set<string>(), opened: new Set<string>() }
    expect(afterCheck(none, farm, 'ernte', true)).toEqual({ checked: new Set(['ernte']), opened: new Set(['farm']) })
    expect(afterCheck(none, loose, 'ideen', true)).toEqual({ checked: new Set(['ideen']), opened: new Set() })
    const both = { checked: new Set(['ernte']), opened: new Set(['farm']) }
    expect(afterCheck(both, farm, 'ernte', false)).toEqual({ checked: new Set(), opened: new Set(['farm']) })
  })

  it('führt mit den Pfeiltasten von der Suche durch die Kästchen und aus dem ersten zurück', () => {
    expect(assignArrowTarget('ArrowDown', 'search')).toBe(0)
    expect(assignArrowTarget('ArrowUp', 'search')).toBeUndefined()
    expect(assignArrowTarget('ArrowDown', 2)).toBe(3)
    expect(assignArrowTarget('ArrowUp', 2)).toBe(1)
    expect(assignArrowTarget('ArrowUp', 0)).toBe('search')
    expect(assignArrowTarget('Enter', 1)).toBeUndefined()
  })
})

describe('Feld „Epic“', () => {
  it('bietet die eingetragenen Epics in ihrer Reihenfolge und danach die nicht eingetragenen', () => {
    const options = epicOptions(gameEpics, gameFeatures)
    expect(options.map(({ id }) => id)).toEqual([...gameEpics.map(({ id }) => id), 'aussenwelt'])
    expect(options.at(-1)).toEqual({ id: 'aussenwelt', title: 'aussenwelt', listed: false })
  })

  it('bietet keine von Hand geschriebene ungültige Epic-ID an und belegt sie auch nicht vor', () => {
    const handwritten = [...gameFeatures, { epic: 'Farm Wirtschaft' }]
    expect(epicOptions(gameEpics, handwritten).map(({ id }) => id)).not.toContain('Farm Wirtschaft')
    expect(usableEpic('Farm Wirtschaft')).toBe('')
    expect(usableEpic('aussenwelt')).toBe('aussenwelt')
    expect(usableEpic(undefined)).toBe('')
  })

  it('verlangt für „Neues Epic …“ einen Titel und merkt, was sich ändert', () => {
    expect(epicChoiceReady(noEpicChoice(NEW_EPIC))).toBe(false)
    expect(epicChoiceReady({ ...noEpicChoice(NEW_EPIC), title: ' Neu ' })).toBe(true)
    expect(epicChoiceReady(noEpicChoice('welt'))).toBe(true)
    expect(epicChanged(noEpicChoice('welt'), 'welt')).toBe(false)
    expect(epicChanged(noEpicChoice(''), 'welt')).toBe(true)
    expect(epicChanged(noEpicChoice(NEW_EPIC), '')).toBe(true)
  })

  it('zählt die Features je Epic', () => {
    expect(featureCountOf(gameFeatures, 'steuerung')).toBe(3)
    expect(featureCountOf(gameFeatures, 'spaeter')).toBe(0)
  })
})
