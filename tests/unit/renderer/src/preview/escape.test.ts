import { describe, expect, it, vi } from 'vitest'
import { handlesEscape, leaveKind } from '../../../../../src/renderer/src/preview/escape'

const esc = { key: 'Escape', defaultPrevented: false }

describe('handlesEscape', () => {
  it('nimmt Esc einer aktiven Ansicht, über der nichts liegt', () => {
    expect(handlesEscape(esc, true, () => false)).toBe(true)
  })

  it('lässt andere Tasten, behandeltes Esc und inaktive Ansichten aus, ohne zu fragen', () => {
    const blocked = vi.fn(() => false)
    expect(handlesEscape({ key: 'a', defaultPrevented: false }, true, blocked)).toBe(false)
    expect(handlesEscape({ key: 'Escape', defaultPrevented: true }, true, blocked)).toBe(false)
    expect(handlesEscape(esc, false, blocked)).toBe(false)
    expect(blocked).not.toHaveBeenCalled()
  })

  it('überlässt Esc dem, was darüber liegt', () => {
    expect(handlesEscape(esc, true, () => true)).toBe(false)
  })
})

describe('leaveKind', () => {
  it('schließt in der geteilten Ansicht die Hälfte, sonst geht es zurück', () => {
    expect(leaveKind(true)).toBe('close')
    expect(leaveKind(false)).toBe('back')
  })
})
