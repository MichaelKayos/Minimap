import { describe, expect, it } from 'vitest'
import { sameList } from '../../../../src/shared/util/same-list'

describe('sameList', () => {
  it('gleich bei denselben Einträgen in derselben Reihenfolge', () => {
    expect(sameList(['a', 'b'], ['a', 'b'])).toBe(true)
    expect(sameList([], [])).toBe(true)
  })

  it('verschieden bei anderer Reihenfolge, Länge oder ohne erste Liste', () => {
    expect(sameList(['b', 'a'], ['a', 'b'])).toBe(false)
    expect(sameList(['a'], ['a', 'b'])).toBe(false)
    expect(sameList(undefined, [])).toBe(false)
  })
})
