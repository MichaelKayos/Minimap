import { describe, expect, it, vi } from 'vitest'
import { rowMenuEvents, rowMenuKey } from '@src/renderer/src/menus/row-menu-keys'

const box = { left: 10, bottom: 50 } as DOMRect
const element = () => ({ getBoundingClientRect: () => box }) as unknown as HTMLElement

describe('Tasten einer Zeile mit Menü (Studio: Prototypen und Designsysteme)', () => {
  it('Enter und Leertaste öffnen, Kontextmenütaste und Umschalt+F10 zeigen das Menü', () => {
    expect(rowMenuKey({ key: 'Enter', shiftKey: false })).toBe('open')
    expect(rowMenuKey({ key: ' ', shiftKey: false })).toBe('open')
    expect(rowMenuKey({ key: 'ContextMenu', shiftKey: false })).toBe('menu')
    expect(rowMenuKey({ key: 'F10', shiftKey: true })).toBe('menu')
  })

  it('andere Tasten und F10 ohne Umschalt bleiben bei der Liste', () => {
    expect(rowMenuKey({ key: 'F10', shiftKey: false })).toBeUndefined()
    expect(rowMenuKey({ key: 'ArrowDown', shiftKey: false })).toBeUndefined()
  })
})

describe('Stelle des Menüs einer Zeile', () => {
  it('Rechtsklick an der Maus, ⋯ unter dem Knopf, die Taste unter der Zeile; der Auslöser bekommt den Fokus zurück', () => {
    const emit = vi.fn()
    const events = rowMenuEvents(emit)
    const opener = element()
    events.menuAt({ clientX: 3, clientY: 4, currentTarget: opener } as unknown as MouseEvent)
    expect(emit).toHaveBeenLastCalledWith('menu', 3, 4, opener)
    events.menuFromButton({ currentTarget: opener } as unknown as MouseEvent)
    expect(emit).toHaveBeenLastCalledWith('menu', 10, 54, opener)
    const preventDefault = vi.fn()
    events.keydown({
      key: 'ContextMenu',
      shiftKey: false,
      currentTarget: opener,
      preventDefault
    } as unknown as KeyboardEvent)
    expect(emit).toHaveBeenLastCalledWith('menu', 34, 50, opener)
    events.keydown({ key: 'Enter', shiftKey: false, currentTarget: opener, preventDefault } as unknown as KeyboardEvent)
    expect(emit).toHaveBeenLastCalledWith('open')
    expect(preventDefault).toHaveBeenCalledTimes(2)
  })

  it('lässt eine fremde Taste unberührt', () => {
    const emit = vi.fn()
    const preventDefault = vi.fn()
    rowMenuEvents(emit).keydown({
      key: 'a',
      shiftKey: false,
      currentTarget: element(),
      preventDefault
    } as unknown as KeyboardEvent)
    expect(emit).not.toHaveBeenCalled()
    expect(preventDefault).not.toHaveBeenCalled()
  })
})
