import { expect, it } from 'vitest'
import { shortened, startOf } from '@src/shared/util/cut-text'

it('kürzt auf die Länge, auch mit der Auslassung', () => {
  expect([startOf('abcd', 4), shortened('abcd', 4)]).toEqual(['abcd', 'abcd'])
  expect([startOf('abcd', 3), shortened('abcd', 3)]).toEqual(['abc', 'ab…'])
})

it('trennt kein Zeichenpaar', () => {
  expect(startOf('a😀b', 2)).toBe('a')
  expect(startOf('a😀b', 3)).toBe('a😀')
  expect(shortened('a😀bc', 3)).toBe('a…')
})
