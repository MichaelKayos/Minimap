import { describe, expect, it } from 'vitest'
import { selectionOffer } from '@src/shared/autopilot/selection-offer'
import { feature } from '../../builders'

/** Das Angebot „Auswahl ins Repo übernehmen“ (always-on-agents/20, Q109): aus der alten lokalen Auswahl (Q3). */

const features = [
  feature({ id: 'a' }),
  feature({ id: 'b', epic: 'welt' }),
  feature({ id: 'c', epic: 'welt' }),
  feature({ id: 'd', epic: 'meer' }),
  feature({ id: 'e', epic: 'welt', sunset: true })
]

describe('Angebot aus der lokalen Auswahl', () => {
  it('nennt die gewählten Features und die Features der gewählten Epics, in der Reihenfolge des Boards', () => {
    expect(selectionOffer({ kind: 'picked', features: ['d', 'a'], epics: ['welt'] }, features)).toEqual({
      features: ['a', 'b', 'c', 'd']
    })
  })

  it('gibt es nicht für „alle Features“: Das gilt als keine Auswahl', () => {
    expect(selectionOffer({ kind: 'all' }, features)).toBeUndefined()
  })

  it('gibt es nicht für eine leere Auswahl oder eine, deren Features es nicht mehr gibt', () => {
    expect(selectionOffer({ kind: 'picked', features: [], epics: [] }, features)).toBeUndefined()
    expect(selectionOffer({ kind: 'picked', features: ['weg'], epics: ['wald'] }, features)).toBeUndefined()
  })

  it('lässt eingestellte Features weg', () => {
    expect(selectionOffer({ kind: 'picked', features: ['e'], epics: [] }, features)).toBeUndefined()
  })
})
