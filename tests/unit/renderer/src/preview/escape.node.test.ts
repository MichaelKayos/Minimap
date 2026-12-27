import { describe, expect, it } from 'vitest'
import { handlesEscape, leaveKind, leaveOnEscape } from '@src/renderer/src/preview/escape'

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

describe('leaveOnEscape: Esc in einer Datei (infrastructure/24)', () => {
  /** Was Esc ausgelöst hat, in Reihenfolge; `prevented`: Die Taste gilt als genommen. */
  function press(event: Partial<typeof esc>, options: { active?: boolean; focus?: boolean; maximized?: boolean } = {}) {
    const calls: string[] = []
    const key = { ...esc, ...event, preventDefault: () => void calls.push('prevented') }
    leaveOnEscape(key, options.active ?? true, {
      back: () => void calls.push('back'),
      exitFocus: () => (calls.push('focus'), options.focus ?? false),
      restore: () => (calls.push('restore'), options.maximized ?? false)
    })
    return calls
  }

  it('führt zurück zum Raster und nimmt die Taste', () => {
    expect(press({})).toEqual(['prevented', 'focus', 'restore', 'back'])
  })

  it('stellt zuerst Fokusansicht oder vergrößertes Feld wieder her', () => {
    expect(press({}, { focus: true })).toEqual(['prevented', 'focus'])
    expect(press({}, { maximized: true })).toEqual(['prevented', 'focus', 'restore'])
  })

  it('im inaktiven Feld, schon genommen oder bei anderer Taste gehört Esc jemand anderem', () => {
    expect(press({}, { active: false })).toEqual([])
    expect(press({ defaultPrevented: true })).toEqual([])
    expect(press({ key: 'Enter' })).toEqual([])
  })
})
