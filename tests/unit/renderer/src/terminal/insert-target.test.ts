import { describe, expect, it } from 'vitest'
import { insertTarget } from '../../../../../src/renderer/src/terminal/insert-target'
import type { SplitView } from '../../../../../src/renderer/src/sessions/split-view'

const whole: SplitView = { active: 'primary' }

const split = (active: 'primary' | 'secondary'): SplitView => ({
  active,
  second: { side: 'right', content: { kind: 'file', path: 'README.md' } }
})

describe('insertTarget', () => {
  it('wählt im Vollbild das bedienbare Terminal', () => {
    expect(insertTarget(whole, { primary: 'a' }, new Set(['a']))).toBe('a')
  })

  // Im Raster, bei einer Datei-Vorschau oder in der Leseansicht gibt es keine
  // Session im Vollbild.
  it('wählt nichts, wenn keine Session im Vollbild ist', () => {
    expect(insertTarget(whole, {}, new Set(['a']))).toBeUndefined()
  })

  // Bis zur ersten Ausgabe läuft noch die Login-Shell, danach kann attach enden.
  it('wählt nichts, solange das Terminal nicht bedienbar ist', () => {
    expect(insertTarget(whole, { primary: 'a' }, new Set())).toBeUndefined()
  })

  it('wählt in der geteilten Ansicht nur die aktive Hälfte', () => {
    const ready = new Set(['a', 'b'])
    const ids = { primary: 'a', secondary: 'b' }
    const both = (active: 'primary' | 'secondary'): SplitView => ({
      active,
      second: { side: 'right', content: { kind: 'session', id: 'b', reading: false } }
    })
    expect(insertTarget(both('primary'), ids, ready)).toBe('a')
    expect(insertTarget(both('secondary'), ids, ready)).toBe('b')
  })

  it('wählt nichts, wenn die aktive Hälfte eine Datei zeigt', () => {
    const ready = new Set(['a'])
    expect(insertTarget(split('secondary'), { primary: 'a' }, ready)).toBeUndefined()
    expect(insertTarget(split('primary'), { primary: 'a' }, ready)).toBe('a')
  })

  it('wählt nichts, wenn die aktive erste Hälfte eine Datei zeigt, auch wenn die zweite ein Terminal hat', () => {
    // Die erste Hälfte zeigt eine Datei, die zweite eine Session.
    const view: SplitView = {
      active: 'primary',
      second: { side: 'right', content: { kind: 'session', id: 'b', reading: false } }
    }
    expect(insertTarget(view, { secondary: 'b' }, new Set(['b']))).toBeUndefined()
  })
})
