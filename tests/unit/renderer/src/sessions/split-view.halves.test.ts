import { describe, expect, it } from 'vitest'
import {
  halfClass,
  isActiveHalf,
  resize,
  shareStyle,
  type Half,
  type Side,
  type SplitView
} from '../../../../../src/renderer/src/sessions/split-view'

const file = { kind: 'file', path: 'notiz.md' } as const
const whole: SplitView = { active: 'primary' }
const split: SplitView = { active: 'secondary', second: { side: 'right', content: file } }
const activate = (view: SplitView, active: Half): SplitView => ({ ...view, active })
const hover = (view: SplitView, hovering: Side): SplitView => ({ ...view, hovering })

describe('isActiveHalf', () => {
  it('nur geteilt ist eine Hälfte hervorgehoben', () => {
    expect(isActiveHalf(whole, 'primary')).toBe(false)
    expect(isActiveHalf(split, 'secondary')).toBe(true)
    expect(isActiveHalf(split, 'primary')).toBe(false)
    expect(isActiveHalf(activate(split, 'primary'), 'primary')).toBe(true)
  })
})

describe('halfClass', () => {
  it('im Vollbild ist die erste Hälfte ganz', () => {
    expect(halfClass(whole, 'primary')).toEqual({ half: false, 'at-left': false, 'at-right': false, current: false })
  })

  it('schon beim Ziehen über eine Zone rückt die erste Hälfte zur Seite, ohne aktiv zu sein', () => {
    expect(halfClass(hover(whole, 'left'), 'primary')).toEqual({
      half: true,
      'at-left': false,
      'at-right': true,
      current: false
    })
  })

  it('geteilt liegen die Hälften gegenüber, die aktive ist `current`', () => {
    expect(halfClass(split, 'primary')).toEqual({ half: true, 'at-left': true, 'at-right': false, current: false })
    expect(halfClass(split, 'secondary')).toEqual({ half: true, 'at-left': false, 'at-right': true, current: true })
    const primary = activate(split, 'primary')
    expect(halfClass(primary, 'primary').current).toBe(true)
    expect(halfClass(primary, 'secondary').current).toBe(false)
  })
})

describe('shareStyle', () => {
  it('im Vollbild ohne Anteil', () => {
    expect(shareStyle(whole, 'primary')).toEqual({})
    expect(shareStyle(whole, 'secondary')).toEqual({})
  })

  it('geteilt der Anteil der eigenen Seite', () => {
    expect(shareStyle(split, 'primary')).toEqual({ '--main-share': '50%' })
    const moved = resize(split, 30)
    expect(shareStyle(moved, 'primary')).toEqual({ '--main-share': '30%' })
    expect(shareStyle(moved, 'secondary')).toEqual({ '--main-share': '70%' })
  })
})
