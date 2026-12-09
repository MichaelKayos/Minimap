import { describe, expect, it } from 'vitest'
import { altAlone, type AltKey } from '../../../../../src/renderer/src/terminal/alt-alone'

const key = (name: string, extra: Partial<AltKey> = {}): AltKey => ({
  key: name,
  ctrlKey: false,
  shiftKey: false,
  metaKey: false,
  repeat: false,
  ...extra
})
const alt = (extra: Partial<AltKey> = {}): AltKey => key('Alt', extra)

describe('Alt allein (app-rahmen/28)', () => {
  it('drücken und loslassen öffnet das Menü, einmal', () => {
    const detector = altAlone()
    detector.keydown(alt())
    expect(detector.keyup(alt())).toBe(true)
    expect(detector.keyup(alt())).toBe(false)
  })

  it('hält man Alt, wiederholt es sich; das öffnet trotzdem', () => {
    const detector = altAlone()
    detector.keydown(alt())
    detector.keydown(alt({ repeat: true }))
    detector.keydown(alt({ repeat: true }))
    expect(detector.keyup(alt())).toBe(true)
  })

  it('eine andere Taste dazwischen öffnet nicht (Alt+F4, Alt+Tab im Fenster)', () => {
    const detector = altAlone()
    detector.keydown(alt())
    detector.keydown(key('F4'))
    expect(detector.keyup(alt())).toBe(false)
  })

  it('AltGr öffnet nicht: als Strg+Alt (Windows) und als AltGraph', () => {
    const windows = altAlone()
    windows.keydown(key('Control', { ctrlKey: true }))
    windows.keydown(alt({ ctrlKey: true }))
    windows.keydown(key('q', { ctrlKey: true }))
    expect(windows.keyup(alt({ ctrlKey: true }))).toBe(false)

    // AltGr ohne Zeichen: Windows meldet beim Loslassen Strg+Alt.
    const released = altAlone()
    released.keydown(key('Control', { ctrlKey: true }))
    released.keydown(alt({ ctrlKey: true }))
    expect(released.keyup(alt({ ctrlKey: true }))).toBe(false)

    const graph = altAlone()
    graph.keydown(key('AltGraph'))
    expect(graph.keyup(key('AltGraph'))).toBe(false)
  })

  it('mit Strg, Umschalt oder Meta öffnet nicht', () => {
    for (const modifier of ['ctrlKey', 'shiftKey', 'metaKey'] as const) {
      const detector = altAlone()
      detector.keydown(alt({ [modifier]: true }))
      expect(detector.keyup(alt())).toBe(false)
    }
    const shifted = altAlone()
    shifted.keydown(key('Shift', { shiftKey: true }))
    shifted.keydown(alt({ shiftKey: true }))
    expect(shifted.keyup(alt({ shiftKey: true }))).toBe(false)
  })

  it('Maus oder Blur dazwischen brechen ab (Alt+Klick im Terminal, Alt+Tab)', () => {
    const detector = altAlone()
    detector.keydown(alt())
    detector.cancel()
    expect(detector.keyup(alt())).toBe(false)
  })

  it('eine andere Taste loslassen öffnet nicht', () => {
    const detector = altAlone()
    detector.keydown(alt())
    expect(detector.keyup(key('x'))).toBe(false)
    expect(detector.keyup(alt())).toBe(false)
  })
})
