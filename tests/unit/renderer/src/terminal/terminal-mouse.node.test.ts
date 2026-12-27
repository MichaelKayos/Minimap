import { describe, expect, it, vi } from 'vitest'
import { guardTerminalMouse } from '@src/renderer/src/terminal/terminal-mouse'

// Maus im Terminal einer Session mit eigenen Tasten (T14, infrastructure/27).

/** Ein Mausereignis in Node: `button` und `buttons` wie im Browser, `stopped` sagt, ob xterm.js es nicht mehr bekommt. */
function mouse(type: string, init: { button?: number; buttons?: number }) {
  const event = Object.assign(new Event(type), { button: 0, buttons: 0, ...init })
  const stop = vi.spyOn(event, 'stopPropagation')
  return { event, stopped: () => stop.mock.calls.length > 0 }
}

function guarded(state: { fullscreen?: boolean; attachState?: string; hasSelection?: boolean } = {}) {
  const element = new EventTarget()
  const stop = guardTerminalMouse(element, () => ({
    fullscreen: true,
    attachState: 'running',
    hasSelection: false,
    ...state
  }))
  const send = (type: string, init: { button?: number; buttons?: number }) => {
    const sent = mouse(type, init)
    element.dispatchEvent(sent.event)
    return sent.stopped()
  }
  return { send, stop }
}

describe('guardTerminalMouse', () => {
  it('die rechte Taste bleibt beim Rechtsklick, nur im bedienbaren Terminal', () => {
    const { send } = guarded()
    expect([send('mousedown', { button: 2 }), send('mouseup', { button: 2 })]).toEqual([true, true])
    expect(send('mousedown', { button: 0 })).toBe(false)
    expect(guarded({ fullscreen: false }).send('mousedown', { button: 2 })).toBe(false)
    expect(guarded({ attachState: 'ended' }).send('mouseup', { button: 2 })).toBe(false)
  })

  it('Bewegungen ohne Taste erreichen claude nicht, solange etwas markiert ist', () => {
    expect(guarded({ hasSelection: true }).send('mousemove', { buttons: 0 })).toBe(true)
    expect(guarded({ hasSelection: true }).send('mousemove', { buttons: 1 })).toBe(false)
    expect(guarded().send('mousemove', { buttons: 0 })).toBe(false)
  })

  it('meldet alle drei Zuhörer wieder ab', () => {
    const { send, stop } = guarded({ hasSelection: true })
    stop()
    expect([send('mousedown', { button: 2 }), send('mouseup', { button: 2 }), send('mousemove', {})]).toEqual([
      false,
      false,
      false
    ])
  })
})
