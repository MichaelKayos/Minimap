/** Das eine Auslesen von Werten der Aufrufe (cli-aufrufe/56). */
import { expect, it } from 'vitest'
import { listValue, textValue } from '@src/shared/cli-calls/values'

it.each([
  ['ein Text', { value: 'plan' }, 'plan', undefined],
  ['ein leerer Text', { value: '' }, '', undefined],
  ['eine Liste', { value: ['a', 'b'] }, undefined, ['a', 'b']],
  ['ein gesetzter Schalter', 'present', undefined, undefined],
  ['ein entfernter Eintrag', 'absent', undefined, undefined],
  ['die Nutzerregeln als Quelle', { source: 'user-rules' }, undefined, undefined],
  ['kein Wert', undefined, undefined, undefined]
] as const)('%s', (_name, value, text, list) => {
  expect(textValue(value)).toBe(text)
  expect(listValue(value)).toEqual(list)
})
