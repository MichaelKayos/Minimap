import { describe, expect, it } from 'vitest'
import {
  assignGroups,
  groupOpen,
  matchesAssign,
  shownInGroup
} from '../../../../../../src/renderer/src/components/workflow/assign-features'
import {
  epicChanged,
  epicChoiceReady,
  epicOptions,
  featureCountOf,
  NEW_EPIC,
  noEpicChoice
} from '../../../../../../src/renderer/src/components/workflow/epic-field'
import { gameEpics, gameFeatures } from '../../../../game-repo.testutil'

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

describe('Feld „Epic“', () => {
  it('bietet die eingetragenen Epics in ihrer Reihenfolge und danach die nicht eingetragenen', () => {
    const options = epicOptions(gameEpics, gameFeatures)
    expect(options.map(({ id }) => id)).toEqual([...gameEpics.map(({ id }) => id), 'aussenwelt'])
    expect(options.at(-1)).toEqual({ id: 'aussenwelt', title: 'aussenwelt', listed: false })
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
