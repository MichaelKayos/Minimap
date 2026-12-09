import { expect, it } from 'vitest'
import { TYPE_AHEAD_MS, TypedWord } from '../../../../../src/renderer/src/terminal/typed-word'

it('hängt Buchstaben klein an, solange die Pause kurz ist, und beginnt danach neu', () => {
  let now = 0
  const word = new TypedWord(() => now)
  expect(word.typing()).toBe(false)
  expect(word.add('A')).toBe('a')
  now += TYPE_AHEAD_MS
  expect(word.typing()).toBe(true)
  expect(word.add('B')).toBe('ab')
  now += TYPE_AHEAD_MS + 1
  expect(word.typing()).toBe(false)
  expect(word.add('c')).toBe('c')
})
