import { describe, expect, it } from 'vitest'
import { presetColor } from '../../../../../src/renderer/src/canvas/colors'

describe('presetColor', () => {
  it('kennt 1 bis 6 und lässt 7 farblos', () => {
    for (const n of ['1', '2', '3', '4', '5', '6']) {
      expect(presetColor(n, 'dark')).toMatch(/^#[0-9a-f]{6}$/)
      expect(presetColor(n, 'light')).toMatch(/^#[0-9a-f]{6}$/)
    }
    expect(presetColor('7', 'dark')).toBeUndefined()
    expect(presetColor('0', 'dark')).toBeUndefined()
  })

  it('gibt für Hell und Dunkel verschiedene Werte', () => {
    expect(presetColor('1', 'light')).not.toBe(presetColor('1', 'dark'))
  })

  it('reicht Hex durch', () => {
    expect(presetColor('#12ab9f', 'dark')).toBe('#12ab9f')
    expect(presetColor('#FFF', 'light')).toBe('#FFF')
  })

  it('lässt Unsinn und fehlende Farbe farblos', () => {
    expect(presetColor(undefined, 'dark')).toBeUndefined()
    expect(presetColor('', 'dark')).toBeUndefined()
    expect(presetColor('red', 'dark')).toBeUndefined()
    expect(presetColor('url(x)', 'dark')).toBeUndefined()
    expect(presetColor('#12', 'dark')).toBeUndefined()
  })
})
