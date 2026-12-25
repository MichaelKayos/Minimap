import { describe, expect, it } from 'vitest'
import { dropMove, tabSlotAt, wheelShift } from '@src/renderer/src/frame/tab-order'
import { frontTab, moveTab, type Tabs } from '@src/renderer/src/frame/tabs'

/** Drei Tabs zu je 120 px nebeneinander. */
const boxes = [0, 120, 240].map((left) => ({ left, width: 120 }))

describe('tabSlotAt (app-rahmen/99)', () => {
  it('nennt die Lücke unter dem Zeiger: links der Mitte davor, rechts dahinter', () => {
    expect(tabSlotAt(10, boxes)).toBe(0)
    expect(tabSlotAt(59, boxes)).toBe(0)
    expect(tabSlotAt(61, boxes)).toBe(1)
    expect(tabSlotAt(200, boxes)).toBe(2)
    expect(tabSlotAt(900, boxes)).toBe(3)
  })
})

describe('dropMove (app-rahmen/99)', () => {
  it('gibt die neue Stelle für `moveTab`; nach rechts zählt der gezogene Tab nicht mit', () => {
    expect(dropMove(0, 3)).toBe(2)
    expect(dropMove(0, 2)).toBe(1)
    expect(dropMove(2, 0)).toBe(0)
  })

  it('an der eigenen Stelle ändert sich nichts', () => {
    expect(dropMove(1, 1)).toBeUndefined()
    expect(dropMove(1, 2)).toBeUndefined()
  })
})

describe('wheelShift (app-rahmen/99)', () => {
  it('das Mausrad rollt die Reihe waagerecht', () => {
    expect(wheelShift({ deltaX: 0, deltaY: 100, deltaMode: 0 })).toBe(100)
    expect(wheelShift({ deltaX: 0, deltaY: -3, deltaMode: 1 })).toBe(-48)
  })

  it('waagerechtes Wischen auf dem Touchpad rollt der Browser selbst', () => {
    expect(wheelShift({ deltaX: 40, deltaY: 5, deltaMode: 0 })).toBe(0)
  })
})

describe('viele Tabs (app-rahmen/99)', () => {
  /** Fünfzig Tabs, vorn der erste. */
  const many = (): Tabs => ({
    list: Array.from({ length: 50 }, (_, id) => ({ id, kind: 'kept' as const, view: { kind: 'archive' as const } })),
    front: 0,
    next: 50
  })

  it('kennt keine Grenze: alle fünfzig bleiben, verschieben schließt keinen', () => {
    const moved = moveTab(many(), 0, 49)
    expect(moved.list).toHaveLength(50)
    expect(moved.list.at(-1)!.id).toBe(0)
    expect(frontTab(moved)?.id).toBe(0)
  })

  it('verschieben bleibt in der Leiste', () => {
    expect(moveTab(many(), 3, 99).list.at(-1)!.id).toBe(3)
    expect(moveTab(many(), 3, -5).list[0]!.id).toBe(3)
  })
})
