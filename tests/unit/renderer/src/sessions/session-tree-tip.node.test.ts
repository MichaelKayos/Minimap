import { describe, expect, it } from 'vitest'
import { tipSpot, tipTop } from '@src/renderer/src/sessions/session-tree-tip'

// Wohin der Tooltip einer Zeile im Session-Baum kommt (sessions/42); früher der E2E-Fall in 22b-session-baum-menue (testing/44).

describe('Tooltip im Session-Baum', () => {
  it('steht rechts neben der Zeile, auf ihrer Höhe, mit Abstand', () => {
    expect(tipSpot({ top: 120, right: 252 }, 1200)).toEqual({ top: 120, left: 260 })
  })

  it('rückt am rechten Fensterrand zurück, aber nicht über den linken hinaus', () => {
    expect(tipSpot({ top: 40, right: 1000 }, 1200)).toEqual({ top: 40, left: 870 })
    expect(tipSpot({ top: 40, right: 200 }, 300)).toEqual({ top: 40, left: 8 })
  })

  it('bleibt auf Höhe der Zeile, wenn er ins Fenster passt', () => {
    expect(tipTop(300, 100, 800)).toBe(300)
  })

  it('rückt nahe am unteren Rand nach oben, 8 px vom Rand', () => {
    expect(tipTop(760, 100, 800)).toBe(692)
  })

  it('bleibt oben im Fenster, auch wenn er höher ist als der Platz', () => {
    expect(tipTop(100, 900, 800)).toBe(8)
  })
})
