import { describe, expect, it } from 'vitest'
import { asObject, isRecord, withoutUndefined } from '@src/shared/util/as-object'

describe('asObject', () => {
  it('nimmt nur echte Objekte, alles andere gilt als leeres', () => {
    const object = { a: 1 }
    expect(asObject(object)).toBe(object)
    for (const value of [undefined, null, 0, 1, '', 'text', true, [], [1, 2]]) {
      expect(asObject(value)).toEqual({})
    }
  })
})

describe('isRecord', () => {
  it('gilt nur für Objekte, nicht für null und Listen', () => {
    expect(isRecord({})).toBe(true)
    expect(isRecord({ a: 1 })).toBe(true)
    for (const value of [undefined, null, 0, '', 'text', true, [], [1]]) expect(isRecord(value)).toBe(false)
  })
})

describe('withoutUndefined', () => {
  it('lässt nur Felder mit Wert, auch `null` und leere Texte', () => {
    expect(withoutUndefined({ a: 1, b: undefined, c: null, d: '' })).toEqual({ a: 1, c: null, d: '' })
    expect(Object.keys(withoutUndefined({ a: undefined }))).toEqual([])
  })
})
