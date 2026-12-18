import { describe, expect, it, vi } from 'vitest'
import { pickerKeys } from '@src/renderer/src/sessions/picker-keys'
import type { PickerChoice } from '@src/renderer/src/sessions/session-picker'

function element(connected = true) {
  return { isConnected: connected, focus: vi.fn() } as unknown as HTMLElement & { focus: ReturnType<typeof vi.fn> }
}

function key(name: string, prevented = false) {
  return { key: name, defaultPrevented: prevented, preventDefault: vi.fn() } as unknown as KeyboardEvent
}

function setup(options: { open?: boolean; stillOpen?: boolean; only?: PickerChoice; opener?: HTMLElement } = {}) {
  const popup = element()
  const services = { close: vi.fn(), rendered: () => Promise.resolve() }
  const inputs = {
    popup: () => popup,
    opener: () => options.opener,
    open: () => options.open ?? true,
    stillOpen: () => options.stillOpen ?? false,
    only: () => options.only,
    pick: vi.fn(() => Promise.resolve()),
    chooseByArrow: vi.fn()
  }
  return { keys: pickerKeys(inputs, services), popup, inputs, services }
}

describe('pickerKeys: Tasten und Fokus des Popups Daneben (infrastructure/27)', () => {
  it('fokussiert beim Öffnen das Popup und gibt den Fokus beim Schließen dem Auslöser zurück', async () => {
    const opener = element()
    const { keys, popup, services } = setup({ opener })
    keys.opened(undefined)
    expect(popup.focus).toHaveBeenCalledWith({ preventScroll: true })
    await keys.dismiss()
    expect(services.close).toHaveBeenCalledOnce()
    expect(opener.focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('ohne Auslöser gilt das fokussierte Element; ist es fort oder bleibt ein Popup offen, kein Fokus', async () => {
    const gone = element(false)
    const fresh = setup()
    fresh.keys.opened(gone)
    await fresh.keys.dismiss()
    expect(gone.focus).not.toHaveBeenCalled()
    const active = element()
    const other = setup({ stillOpen: true })
    other.keys.opened(active)
    await other.keys.dismiss()
    expect(active.focus).not.toHaveBeenCalled()
  })

  it('mit genau einer Wahl wählt es gleich, statt das Popup zu fokussieren', () => {
    const only: PickerChoice = { kind: 'session', id: 's1' }
    const { keys, popup, inputs } = setup({ only })
    keys.opened(undefined)
    expect(inputs.pick).toHaveBeenCalledWith(only)
    expect(popup.focus).not.toHaveBeenCalled()
  })

  it('Esc schließt, Pfeile wählen die Seite; beim Ziehen oder schon behandelt nichts', () => {
    const { keys, inputs, services } = setup()
    const escape = key('Escape')
    keys.onKeydown(escape)
    expect(escape.preventDefault).toHaveBeenCalled()
    expect(services.close).toHaveBeenCalledOnce()
    const arrow = key('ArrowLeft')
    keys.onKeydown(arrow)
    expect(inputs.chooseByArrow).toHaveBeenCalledWith(arrow)
    keys.onKeydown(key('Escape', true))
    expect(services.close).toHaveBeenCalledOnce()
    const dragging = setup({ open: false })
    dragging.keys.onKeydown(key('Escape'))
    expect(dragging.services.close).not.toHaveBeenCalled()
  })
})
