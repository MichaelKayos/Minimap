import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { clipboard } from '@src/shared/contract/clipboard'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Zwischenablage', () => {
  it('übernimmt nur eine PNG-Datei als Bild', () => {
    expect(accepts(clipboard.writeImage.input, new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true)
    expect(accepts(clipboard.writeImage.input, new TextEncoder().encode('<svg/>'))).toBe(false)
  })
  it('liest ohne Eingabe und schreibt Text', () => {
    expect(accepts(clipboard.readText.input, undefined)).toBe(true)
    expect(accepts(clipboard.readPaste.input, undefined)).toBe(true)
    expect(accepts(clipboard.writeText.input, 'markiert')).toBe(true)
    expect(accepts(clipboard.writeText.input, { text: 'x' })).toBe(false)
  })
})
