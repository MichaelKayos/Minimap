import { describe, expect, it } from 'vitest'
import { clip, measure } from '@src/shared/prompts/clip'

/** Die sichtbare Marke zwischen Kopf und Ende. */
const MARK = '\n[…]\n'
const bytes = (text: string) => new TextEncoder().encode(text).length
/** Keine einzelne Hälfte eines Ersatzpaars. */
const wellFormed = (text: string) =>
  !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(text)

describe('Kürzen an Zeichengrenzen', () => {
  it('misst in UTF-16-Einheiten wie heute oder in UTF-8-Bytes', () => {
    expect(measure('aä😀', 'chars')).toBe(4)
    expect(measure('aä😀', 'bytes')).toBe(1 + 2 + 4)
  })

  it('lässt einen Text in der Grenze unverändert', () => {
    expect(clip('abc', 3, 'chars')).toBe('abc')
    expect(clip('ää', 4, 'bytes')).toBe('ää')
  })

  it('behält Kopf und Ende mit sichtbarer Marke, innerhalb der Grenze', () => {
    const text = 'Auftrag: ' + 'x'.repeat(200) + ' Nächster Schritt: prüfen'
    const clipped = clip(text, 100, 'chars')
    expect(clipped.length).toBeLessThanOrEqual(100)
    expect(clipped).toContain(MARK)
    expect(clipped.startsWith('Auftrag: ')).toBe(true)
    expect(clipped.endsWith('prüfen')).toBe(true)
    const [head, tail] = clipped.split(MARK)
    expect(head!.length).toBeGreaterThan(tail!.length)
  })

  it.each([30, 31, 32, 33, 50, 51])('teilt kein Ersatzpaar, weder am Kopf noch am Ende (Grenze %i)', (limit) => {
    const text = '😀'.repeat(40)
    const clipped = clip(text, limit, 'chars')
    expect(clipped.length).toBeLessThanOrEqual(limit)
    expect(wellFormed(clipped)).toBe(true)
    const [head, tail] = clipped.split(MARK)
    expect(head!.length % 2).toBe(0)
    expect(tail!.length % 2).toBe(0)
    expect(tail!.length).toBeGreaterThan(0)
  })

  it.each([20, 21, 22, 23, 40, 41])('teilt keine UTF-8-Folge an der Grenze (%i Bytes)', (limit) => {
    const text = 'ä€😀'.repeat(20)
    const clipped = clip(text, limit, 'bytes')
    expect(bytes(clipped)).toBeLessThanOrEqual(limit)
    expect(wellFormed(clipped)).toBe(true)
    expect(new TextDecoder('utf-8', { fatal: true }).decode(new TextEncoder().encode(clipped))).toBe(clipped)
    expect(clipped.startsWith('ä')).toBe(true)
    expect(clipped).toContain(MARK)
  })

  it('zählt eine einzelne Hälfte eines Ersatzpaars als drei Bytes wie der Kodierer', () => {
    expect(measure('\uD800', 'bytes')).toBe(bytes('\uD800'))
  })

  it('nimmt bei einer Grenze unter der Marke nur den Kopf', () => {
    expect(clip('abcdefgh', 4, 'chars')).toBe('abcd')
    expect(clip('😀😀😀', 3, 'chars')).toBe('😀')
    expect(clip('abc', 0, 'chars')).toBe('')
  })
})
