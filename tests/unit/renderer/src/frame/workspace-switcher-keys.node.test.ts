import { afterEach, describe, expect, it, vi } from 'vitest'
import { switcherKeydown } from '@src/renderer/src/frame/workspace-switcher-keys'

class FakeInput {}

const rows = [
  { key: 'a', id: 'a', name: 'Eins', group: 0, manage: 'view' as const },
  { key: 'b', id: 'b', name: 'Zwei', group: 0 },
  { key: 'c', id: null, name: 'Drei', group: 1 }
]

function setup() {
  const buttons = rows.map(
    () => ({ focus: vi.fn() }) as unknown as HTMLButtonElement & { focus: ReturnType<typeof vi.fn> }
  )
  const services = { close: vi.fn(), showMenu: vi.fn(), focusSearch: vi.fn(), choose: vi.fn() }
  const keydown = switcherKeydown({ buttons: () => buttons, rows: () => rows }, services)
  const press = (key: string, target: unknown, more: Partial<KeyboardEvent> = {}) => {
    const event = {
      key,
      target,
      altKey: false,
      shiftKey: false,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      ...more
    }
    keydown(event as unknown as KeyboardEvent)
    return event
  }
  return { buttons, services, press }
}

describe('switcherKeydown: Tasten in der Bibliothek der Arbeitsflächen (infrastructure/27)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('Esc schließt, auch außerhalb der Zeilen', () => {
    const { services, press } = setup()
    const event = press('Escape', {})
    expect(services.close).toHaveBeenCalledOnce()
    expect(event.stopPropagation).toHaveBeenCalled()
  })

  it('die Pfeile gehen durch die Zeilen, über die erste hinaus in die Suche', () => {
    vi.stubGlobal('HTMLInputElement', FakeInput)
    const { buttons, services, press } = setup()
    press('ArrowDown', buttons[0])
    expect(buttons[1]?.focus).toHaveBeenCalled()
    press('ArrowUp', buttons[0])
    expect(services.focusSearch).toHaveBeenCalled()
    press('ArrowDown', new FakeInput())
    expect(buttons[0]?.focus).toHaveBeenCalled()
  })

  it('Enter in der Suche wählt den ersten Treffer; andere Ziele bleiben unberührt', () => {
    vi.stubGlobal('HTMLInputElement', FakeInput)
    const { services, press } = setup()
    press('Enter', new FakeInput())
    expect(services.choose).toHaveBeenCalledWith(rows[0])
    const elsewhere = press('ArrowDown', {})
    expect(elsewhere.preventDefault).not.toHaveBeenCalled()
  })

  it('Kontextmenü-Taste und Umschalt+F10 öffnen das Menü nur an einer verwaltbaren Zeile', () => {
    const { buttons, services, press } = setup()
    press('ContextMenu', buttons[0])
    expect(services.showMenu).toHaveBeenCalledWith(rows[0], buttons[0])
    press('F10', buttons[0], { shiftKey: true })
    expect(services.showMenu).toHaveBeenCalledTimes(2)
    press('ContextMenu', buttons[1])
    expect(services.showMenu).toHaveBeenCalledTimes(2)
  })
})
