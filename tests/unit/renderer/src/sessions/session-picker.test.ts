import { describe, expect, it } from 'vitest'
import { session } from '../../../builders'
import {
  blockReason,
  cardTitle,
  isNewBlocked,
  isUnavailable,
  openHereIds,
  selectionLine
} from '@src/renderer/src/sessions/session-picker'

describe('Welche Sessions hier offen sind', () => {
  it('nimmt alle Felder und lässt Leeres weg', () => {
    expect([...openHereIds(['a', 'b', 'c'])]).toEqual(['a', 'b', 'c'])
    expect([...openHereIds([undefined, 'b'])]).toEqual(['b'])
    expect([...openHereIds([null, undefined])]).toEqual([])
    expect([...openHereIds(['', 'b'])]).toEqual(['b'])
  })

  it('zählt dieselbe Session einmal', () => {
    expect(openHereIds(['a', 'a']).size).toBe(1)
  })
})

describe('Gesperrte Karten im Popup', () => {
  const here = new Set(['open'])

  it('sperrt eine Session, die schon hier offen ist', () => {
    expect(isUnavailable(session({ id: 'open', location: 'app' }), here, [])).toBe(true)
  })

  it('sperrt eine Session ohne bekannten Ort', () => {
    expect(isUnavailable(session({ id: 'x' }), here, [])).toBe(true)
  })

  it('gibt eine Session ohne Ort frei, wenn sie schon angehängt ist', () => {
    expect(isUnavailable(session({ id: 'x' }), here, ['x'])).toBe(false)
  })

  it('lässt Sessions mit Ort zu, auch ohne Anhang', () => {
    for (const location of ['app', 'terminal', 'background', 'nowhere'] as const) {
      expect(isUnavailable(session({ id: 'x', location }), here, [])).toBe(false)
    }
  })
})

describe('Titel der Karte', () => {
  const words = {
    alreadyOpen: 'schon offen',
    locationUnknown: 'Ort unbekannt',
    withReason: (title: string, reason: string) => `${title} (${reason})`
  }

  it('lässt den Titel einer freien Karte allein', () => {
    expect(cardTitle('Alpha', { openHere: false, unavailable: false }, words)).toBe('Alpha')
  })

  it('nennt bei einer offenen Karte, dass sie schon offen ist', () => {
    expect(cardTitle('Alpha', { openHere: true, unavailable: true }, words)).toBe('Alpha (schon offen)')
  })

  it('nennt bei einer sonst gesperrten Karte den unbekannten Ort', () => {
    expect(cardTitle('Alpha', { openHere: false, unavailable: true }, words)).toBe('Alpha (Ort unbekannt)')
  })
})

describe('Neue Session und neues Terminal im Fenster „Daneben“ (terminal/56)', () => {
  it.each([
    ['session', undefined, false],
    ['session', 'claudeUnavailable', true],
    ['session', 'claudePending', true],
    ['shell', undefined, false],
    ['shell', 'claudeUnavailable', false],
    ['shell', 'claudePending', false]
  ] as const)('%s bei Sperre %s ist gesperrt: %s', (what, block, blocked) => {
    expect(isNewBlocked(what, block)).toBe(blocked)
  })
})

describe('Grund einer gesperrten Karte', () => {
  it('nennt zuerst, dass die Session schon offen ist, dann den unbekannten Ort', () => {
    expect(blockReason({ openHere: true, unavailable: true })).toBe('alreadyOpen')
    expect(blockReason({ openHere: false, unavailable: true })).toBe('locationUnknown')
    expect(blockReason({ openHere: false, unavailable: false })).toBeUndefined()
  })
})

describe('Zeile über den Seiten-Knöpfen', () => {
  const words = { selected: (title: string) => `Gewählt: ${title}`, noneAvailable: 'Nichts frei', chooseItem: 'Wähle' }
  const state = { selectedTitle: undefined, cannotChoose: true, nothingToChoose: false, noItems: false }

  it('nennt das Gewählte, wenn es sich wählen lässt', () => {
    expect(selectionLine({ ...state, selectedTitle: 'A', cannotChoose: false }, words)).toBe('Gewählt: A')
    expect(selectionLine({ ...state, selectedTitle: 'A' }, words)).toBe('Wähle')
  })
  it('sagt ohne freie Einträge „nichts frei“ und ohne Einträge nichts', () => {
    expect(selectionLine({ ...state, nothingToChoose: true }, words)).toBe('Nichts frei')
    expect(selectionLine({ ...state, nothingToChoose: true, noItems: true }, words)).toBe('')
  })
})
