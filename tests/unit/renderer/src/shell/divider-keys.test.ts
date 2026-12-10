import { describe, expect, it } from 'vitest'
import { dividerKeyTarget, dividerShareAt, dividerStep } from '../../../../../src/renderer/src/shell/divider-keys'

const bounds = { low: 20, high: 70 }

describe('Tasten am Teiler', () => {
  it('bewegt nebeneinander mit links und rechts um einen Schritt', () => {
    expect(dividerKeyTarget('ArrowLeft', true, 50, bounds)).toBe(50 - dividerStep)
    expect(dividerKeyTarget('ArrowRight', true, 50, bounds)).toBe(50 + dividerStep)
  })

  it('bewegt untereinander mit oben und unten', () => {
    expect(dividerKeyTarget('ArrowUp', false, 50, bounds)).toBe(50 - dividerStep)
    expect(dividerKeyTarget('ArrowDown', false, 50, bounds)).toBe(50 + dividerStep)
  })

  it('ignoriert die Pfeile der anderen Richtung', () => {
    expect(dividerKeyTarget('ArrowUp', true, 50, bounds)).toBeUndefined()
    expect(dividerKeyTarget('ArrowDown', true, 50, bounds)).toBeUndefined()
    expect(dividerKeyTarget('ArrowLeft', false, 50, bounds)).toBeUndefined()
    expect(dividerKeyTarget('ArrowRight', false, 50, bounds)).toBeUndefined()
  })

  it('setzt Home und End an die Grenzen beider Nachbarn, in beiden Richtungen', () => {
    for (const vertical of [true, false]) {
      expect(dividerKeyTarget('Home', vertical, 50, bounds)).toBe(20)
      expect(dividerKeyTarget('End', vertical, 50, bounds)).toBe(70)
    }
  })

  it('lässt andere Tasten liegen', () => {
    for (const key of ['Tab', 'Enter', ' ', 'a', 'PageUp'])
      expect(dividerKeyTarget(key, true, 50, bounds)).toBeUndefined()
  })
})

describe('Zeiger am Teiler', () => {
  const area = { left: 100, top: 40, width: 400, height: 200 }

  it('misst nebeneinander in der Breite ab der linken Kante', () => {
    expect(dividerShareAt({ x: 300, y: 999 }, area, true)).toBe(50)
    expect(dividerShareAt({ x: 100, y: 0 }, area, true)).toBe(0)
  })

  it('misst untereinander in der Höhe ab der oberen Kante', () => {
    expect(dividerShareAt({ x: 999, y: 90 }, area, false)).toBe(25)
  })

  it('lässt Werte außerhalb stehen; begrenzt wird erst beim Verschieben', () => {
    expect(dividerShareAt({ x: 0, y: 0 }, area, true)).toBe(-25)
    expect(dividerShareAt({ x: 600, y: 0 }, area, true)).toBe(125)
  })
})
