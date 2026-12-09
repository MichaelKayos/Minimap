import { describe, expect, it } from 'vitest'
import { handlesEscape, leaveKind } from '../../../../../src/renderer/src/preview/escape'

const esc = { key: 'Escape', defaultPrevented: false }

describe('handlesEscape', () => {
  it('nimmt Esc einer aktiven Ansicht', () => {
    expect(handlesEscape(esc, true)).toBe(true)
  })

  it('lässt andere Tasten, behandeltes Esc und inaktive Ansichten aus', () => {
    expect(handlesEscape({ key: 'a', defaultPrevented: false }, true)).toBe(false)
    expect(handlesEscape({ key: 'Escape', defaultPrevented: true }, true)).toBe(false)
    expect(handlesEscape(esc, false)).toBe(false)
  })
})

describe('leaveKind', () => {
  it('schließt in der geteilten Ansicht die Hälfte, sonst geht es zurück', () => {
    expect(leaveKind(true)).toBe('close')
    expect(leaveKind(false)).toBe('back')
  })
})
