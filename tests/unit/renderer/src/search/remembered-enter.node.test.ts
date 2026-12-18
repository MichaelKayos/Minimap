import { describe, expect, it } from 'vitest'
import { rememberedEnter } from '@src/renderer/src/search/remembered-enter'

describe('Enter vor den Treffern (suche/04)', () => {
  it('ohne gemerktes Enter geschieht nichts', () => {
    expect(rememberedEnter(false, 3, 1)).toBe('none')
  })

  it('öffnet, sobald es Treffer gibt', () => {
    expect(rememberedEnter(true, 1, 1)).toBe('open')
    expect(rememberedEnter(true, 2, 0)).toBe('open')
  })

  it('wartet, solange Quellen fehlen, und verwirft es, wenn alle ohne Treffer fertig sind', () => {
    expect(rememberedEnter(true, 0, 1)).toBe('wait')
    expect(rememberedEnter(true, 0, 0)).toBe('drop')
  })
})
