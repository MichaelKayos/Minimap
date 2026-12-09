import { describe, expect, it } from 'vitest'
import { activate, setShare, single, split, type Layout } from '../../../../src/renderer/src/layout'
import { isActivePane, paneClass, shareStyle, shares, sideOf, type Drawing } from '../../../../src/renderer/src/split-view'

const file = { kind: 'file', path: 'notiz.md' } as const
const whole: Drawing = { layout: single('p1', file) }
/** Das Vollbild `p1`, rechts daneben `p2`, das aktiv ist. */
const splitLayout: Layout = split(single('p1', file), 'p1', 'right', 'p2', file)
const halves: Drawing = { layout: splitLayout }
const hover = (drawing: Drawing, hovering: 'left' | 'right'): Drawing => ({ ...drawing, hovering })

describe('isActivePane', () => {
  it('nur geteilt ist ein Feld hervorgehoben', () => {
    expect(isActivePane(whole, 'p1')).toBe(false)
    expect(isActivePane(halves, 'p2')).toBe(true)
    expect(isActivePane(halves, 'p1')).toBe(false)
    expect(isActivePane({ layout: activate(splitLayout, 'p1') }, 'p1')).toBe(true)
    expect(isActivePane(halves, undefined)).toBe(false)
  })
})

describe('sideOf', () => {
  it('Vollbild, Hälften nach der Lage im Baum, die freie Stelle beim Ziehen', () => {
    expect(sideOf(whole, 'p1')).toBe('full')
    expect(sideOf(halves, 'p1')).toBe('left')
    expect(sideOf(halves, 'p2')).toBe('right')
    expect(sideOf({ layout: split(single('p1'), 'p1', 'left', 'p2') }, 'p1')).toBe('right')
    expect(sideOf(hover(whole, 'left'), 'p1')).toBe('right')
    expect(sideOf(hover(whole, 'left'), undefined)).toBe('left')
    expect(sideOf(halves, undefined)).toBeUndefined()
    expect(sideOf(halves, 'p9')).toBeUndefined()
    expect(sideOf({ layout: undefined }, undefined)).toBeUndefined()
  })
})

describe('paneClass', () => {
  it('im Vollbild ist das Feld ganz', () => {
    expect(paneClass(whole, 'p1')).toEqual({ half: false, 'at-left': false, 'at-right': false, current: false })
  })

  it('schon beim Ziehen über eine Zone rückt das Feld zur Seite, ohne aktiv zu sein', () => {
    expect(paneClass(hover(whole, 'left'), 'p1')).toEqual({ half: true, 'at-left': false, 'at-right': true, current: false })
  })

  it('geteilt liegen die Felder gegenüber, das aktive ist `current`', () => {
    expect(paneClass(halves, 'p1')).toEqual({ half: true, 'at-left': true, 'at-right': false, current: false })
    expect(paneClass(halves, 'p2')).toEqual({ half: true, 'at-left': false, 'at-right': true, current: true })
    const first: Drawing = { layout: activate(splitLayout, 'p1') }
    expect(paneClass(first, 'p1').current).toBe(true)
    expect(paneClass(first, 'p2').current).toBe(false)
  })
})

describe('shareStyle und shares', () => {
  it('im Vollbild ohne Anteil', () => {
    expect(shareStyle(whole, 'p1')).toEqual({})
    expect(shareStyle(whole, undefined)).toEqual({})
    expect(shares(whole)).toEqual({ left: 50, right: 50 })
  })

  it('geteilt der Anteil der eigenen Seite', () => {
    expect(shareStyle(halves, 'p1')).toEqual({ '--main-share': '50%' })
    const moved: Drawing = { layout: setShare(splitLayout, [], 0, 30) }
    expect(shareStyle(moved, 'p1')).toEqual({ '--main-share': '30%' })
    expect(shareStyle(moved, 'p2')).toEqual({ '--main-share': '70%' })
    expect(shares(moved)).toEqual({ left: 30, right: 70 })
  })

  it('beim Ziehen über eine Zone je die Hälfte', () => {
    expect(shareStyle(hover(whole, 'right'), 'p1')).toEqual({ '--main-share': '50%' })
    expect(shareStyle(hover(whole, 'right'), undefined)).toEqual({ '--main-share': '50%' })
  })
})
