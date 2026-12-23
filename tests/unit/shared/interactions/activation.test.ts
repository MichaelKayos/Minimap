import { describe, expect, it } from 'vitest'
import { resolveActivation, storedChoiceOf } from '@src/shared/interactions/activation'

describe('Aktivierung der Interaktionen (Q75, Q92)', () => {
  it.each([
    ['default', false, false, 'default'],
    ['default', true, true, 'default'],
    ['on', false, true, 'environment'],
    ['off', true, false, 'environment'],
    ['on', true, true, 'environment']
  ] as const)('Umgebung %s mit globaler Vorgabe %s ergibt %s aus %s', (choice, globalDefault, active, source) => {
    expect(resolveActivation({ choice, globalDefault })).toEqual({ active, source })
  })

  it('liest einen alten Eintrag { enabled: true } als „ein“, die gesäte Datei aus Ticket 05 gilt weiter', () => {
    expect(storedChoiceOf({ enabled: true })).toBe('on')
  })

  it('liest { enabled: false } als „aus“, ohne Eintrag oder ungültig als Vorgabe', () => {
    expect(storedChoiceOf({ enabled: false })).toBe('off')
    expect(storedChoiceOf(undefined)).toBe('default')
    expect(storedChoiceOf({ enabled: 'ja' })).toBe('default')
    expect(storedChoiceOf('on')).toBe('default')
  })
})
