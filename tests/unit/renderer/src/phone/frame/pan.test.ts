import { afterEach, expect, it } from 'vitest'
import { canPan } from '@src/renderer/src/phone/frame/pan'

afterEach(() => document.body.replaceChildren())

function box(overflowY: string, content: number): HTMLElement {
  const element = document.body.appendChild(document.createElement('div'))
  element.style.overflowY = overflowY
  Object.defineProperties(element, { scrollHeight: { value: content }, clientHeight: { value: 100 } })
  return element.appendChild(document.createElement('p'))
}

it('lässt einen Wisch nur dort zu, wo etwas zu rollen ist', () => {
  expect(canPan(box('auto', 300))).toBe(true)
  expect(canPan(box('auto', 100))).toBe(false)
  expect(canPan(box('visible', 300))).toBe(false)
  expect(canPan(null)).toBe(false)
})

it('stört das Markieren im Eingabefeld nicht', () => {
  const field = document.body.appendChild(document.createElement('textarea'))
  field.value = 'Ein Auftrag'
  field.setSelectionRange(0, 0)
  expect(canPan(field)).toBe(false)
  field.setSelectionRange(0, 3)
  expect(canPan(field)).toBe(true)
})
