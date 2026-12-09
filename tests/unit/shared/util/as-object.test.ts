import { describe, expect, it } from 'vitest'
import { asObject } from '../../../../src/shared/util/as-object'

describe('asObject', () => {
  it('nimmt nur echte Objekte, alles andere gilt als leeres', () => {
    const object = { a: 1 }
    expect(asObject(object)).toBe(object)
    for (const value of [undefined, null, 0, 1, '', 'text', true, [], [1, 2]]) {
      expect(asObject(value)).toEqual({})
    }
  })
})
