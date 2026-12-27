import { describe, expect, it, vi } from 'vitest'
import { RIBBON_AREAS, type RibbonArea } from '@src/shared/ribbon-areas'
import { ribbonKeys } from '@src/renderer/src/frame/ribbon-keys'

type FakeButton = HTMLButtonElement & { focus: ReturnType<typeof vi.fn> }

function button(id: string): FakeButton {
  const one = {
    id,
    focus: vi.fn(),
    getBoundingClientRect: () => ({ left: 4, bottom: 40 }),
    closest: () => one
  }
  return one as unknown as FakeButton
}

function setup(visible: RibbonArea[]) {
  const buttons = [...visible.map((area) => button('ribbon-' + area)), button('ribbon-settings')]
  const menuArea = { current: undefined as RibbonArea | undefined }
  const services = {
    open: vi.fn((area: RibbonArea | undefined) => void (menuArea.current = area)),
    close: vi.fn(() => menuArea.current),
    rendered: () => Promise.resolve()
  }
  const keys = ribbonKeys({ buttons: () => buttons, visible: () => visible }, services)
  const press = (key: string, target: FakeButton, more: Partial<KeyboardEvent> = {}) => {
    const event = {
      key,
      target,
      shiftKey: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      preventDefault: vi.fn(),
      ...more
    }
    keys.onKey(event as unknown as KeyboardEvent)
    return event
  }
  return { keys, buttons, services, press }
}

const areas: RibbonArea[] = RIBBON_AREAS.slice(0, 2)

describe('ribbonKeys: Tasten und Kontextmenü des Ribbons (infrastructure/27)', () => {
  it('die Pfeile laufen reihum, mit Strg bleibt die Taste unberührt', () => {
    const { buttons, press } = setup(areas)
    press('ArrowUp', buttons[0]!)
    expect(buttons[2]?.focus).toHaveBeenCalled()
    const held = press('ArrowDown', buttons[0]!, { ctrlKey: true })
    expect(held.preventDefault).not.toHaveBeenCalled()
  })

  it('Umschalt+F10 öffnet das Menü am Bereich unter seinem Knopf', () => {
    const { buttons, services, press } = setup(areas)
    press('F10', buttons[1]!, { shiftKey: true })
    expect(services.open).toHaveBeenCalledWith(areas[1], 4, 40)
    press('ContextMenu', buttons[2]!)
    expect(services.open).toHaveBeenLastCalledWith(undefined, 4, 40)
  })

  it('nach dem Menü zurück zum Bereich; ist er ausgeblendet, zum Knopf an seiner Stelle', async () => {
    const { keys, buttons, services } = setup(areas)
    keys.showMenu(buttons[1]!, 0, 0)
    await keys.onMenuClose(true)
    expect(buttons[1]?.focus).toHaveBeenCalledOnce()
    const hidden = setup(areas)
    hidden.keys.showMenu(hidden.buttons[1]!, 0, 0)
    hidden.services.close.mockReturnValueOnce(RIBBON_AREAS[5])
    await hidden.keys.onMenuClose(true)
    expect(hidden.buttons[1]?.focus).toHaveBeenCalledOnce()
    await keys.onMenuClose(false)
    expect(services.close).toHaveBeenCalledTimes(2)
    expect(buttons[1]?.focus).toHaveBeenCalledOnce()
  })
})
