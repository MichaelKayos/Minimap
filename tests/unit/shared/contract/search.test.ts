import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { search } from '../../../../src/shared/contract/search'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Suche', () => {
  it('startet nur mit einer ganzen Zahl als Nummer und hält ohne Eingabe an', () => {
    expect(accepts(search.start.input, Date.now())).toBe(true)
    expect(accepts(search.start.input, '17')).toBe(false)
    expect(accepts(search.stop.input, undefined)).toBe(true)
    expect(accepts(search.stop.input, 1)).toBe(false)
  })
})
