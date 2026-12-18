import { describe, expect, it } from 'vitest'
import { tabAfterKey } from '@src/renderer/src/util/tabs'

const tabs = ['eins', 'zwei', 'drei'] as const

describe('tabAfterKey', () => {
  it('geht mit den Pfeiltasten im Kreis', () => {
    expect(tabAfterKey('ArrowRight', 'eins', tabs)).toBe('zwei')
    expect(tabAfterKey('ArrowRight', 'drei', tabs)).toBe('eins')
    expect(tabAfterKey('ArrowLeft', 'eins', tabs)).toBe('drei')
    expect(tabAfterKey('ArrowLeft', 'zwei', tabs)).toBe('eins')
  })

  it('springt mit Pos1 und Ende zum ersten und letzten', () => {
    expect(tabAfterKey('Home', 'drei', tabs)).toBe('eins')
    expect(tabAfterKey('End', 'eins', tabs)).toBe('drei')
  })

  it('lässt andere Tasten liegen', () => {
    expect(tabAfterKey('Enter', 'eins', tabs)).toBeUndefined()
    expect(tabAfterKey('ArrowDown', 'eins', tabs)).toBeUndefined()
  })

  it('ohne Reiter keiner', () => {
    expect(tabAfterKey('Home', 'eins', [])).toBeUndefined()
  })
})
