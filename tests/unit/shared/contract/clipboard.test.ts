import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { clipboard } from '../../../../src/shared/contract/clipboard'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Zwischenablage', () => {
  it('liest ohne Eingabe und schreibt nur Text', () => {
    expect(accepts(clipboard.readText.input, undefined)).toBe(true)
    expect(accepts(clipboard.readPaste.input, undefined)).toBe(true)
    expect(accepts(clipboard.writeText.input, 'markiert')).toBe(true)
    expect(accepts(clipboard.writeText.input, { text: 'x' })).toBe(false)
  })
})
