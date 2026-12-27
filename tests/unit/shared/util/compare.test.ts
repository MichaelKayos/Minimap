import { describe, expect, it } from 'vitest'
import { compareText } from '@src/shared/util/compare'

describe('compareText', () => {
  it('ordnet nach Zeichen, Großbuchstaben vor Kleinbuchstaben, ohne Sprache des Systems', () => {
    expect(['b', 'a', 'B', 'ä'].sort(compareText)).toEqual(['B', 'a', 'b', 'ä'])
  })

  it('null bei gleichem Text', () => {
    expect(compareText('alpha', 'alpha')).toBe(0)
  })
})
