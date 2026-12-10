import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ nativeImage: { createFromBitmap: vi.fn(() => ({})) } }))

const { dotBitmap } = await import('../../../../../src/main/adapters/electron/attention-dot')

describe('Punkt für das Symbol', () => {
  it('malt einen Kreis in der Farbe, außen durchsichtig, als BGRA', () => {
    const size = 16
    const bitmap = dotBitmap('#e0a33a', size)
    expect(bitmap.length).toBe(size * size * 4)
    const pixel = (x: number, y: number): number[] => [...bitmap.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)]
    expect(pixel(8, 8)).toEqual([0x3a, 0xa3, 0xe0, 255])
    expect(pixel(0, 0)[3]).toBe(0)
  })
})
