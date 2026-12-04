import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { preview } from './preview'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Vorschau', () => {
  it('kennt nur die zwei Hälften', () => {
    expect(accepts(preview.show.input, { slot: 'primary', path: 'a.txt' })).toBe(true)
    expect(accepts(preview.show.input, { slot: 'secondary' })).toBe(true)
    expect(accepts(preview.show.input, { slot: 'third', path: 'a.txt' })).toBe(false)
    expect(accepts(preview.show.input, { slot: 'primary', path: 3 })).toBe(false)
  })
})
