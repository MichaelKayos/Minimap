import { expect, it } from 'vitest'
import { keyboardSizes } from '@src/renderer/src/phone/frame/keyboard'

const upright = { width: 390, height: 780 }

it('schätzt die Tastatur erst und kennt sie nach dem ersten Öffnen, je Ausrichtung', () => {
  const sizes = keyboardSizes()
  sizes.note(upright, false)
  expect(sizes.expected(upright)).toBeLessThan(780 - 340)
  expect(sizes.note({ width: 390, height: 470 }, true)).toBe(true)
  expect(sizes.expected(upright)).toBe(470)
  const across = { width: 844, height: 340 }
  sizes.note(across, false)
  expect(sizes.expected(across)).toBeLessThan(140)
})

it('hält ein kleineres Fenster ohne Tippen und die Leisten des Browsers nicht für die Tastatur', () => {
  const sizes = keyboardSizes()
  sizes.note(upright, false)
  expect(sizes.note({ width: 390, height: 440 }, false)).toBe(false)
  expect(sizes.note({ width: 390, height: 700 }, true)).toBe(false)
})

it('erwartet keine mehr, wo keine aufging, bis doch eine kommt', () => {
  const sizes = keyboardSizes()
  sizes.note(upright, false)
  sizes.absent(upright)
  expect(sizes.expected(upright)).toBeUndefined()
  sizes.note({ width: 390, height: 450 }, true)
  expect(sizes.expected(upright)).toBe(450)
})
