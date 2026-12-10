import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import type { PlatformId } from '../../../../src/main/ports/host-platform'
import {
  followWindowLifecycle,
  quitsWhenAllClosed,
  showsStartOnActivate
} from '../../../../src/main/app/window-lifecycle'

function setup(platform: PlatformId, openWindows = 0, quitting = false) {
  const app = new EventEmitter()
  const deps = {
    platform,
    openWindowCount: () => openWindows,
    showStartWindow: vi.fn(),
    requestQuit: vi.fn(),
    quitting: () => quitting
  }
  followWindowLifecycle(app, 'window-all-closed', deps)
  followWindowLifecycle(app, 'activate', deps)
  return { app, deps }
}

describe('Fenster-Lebenszyklus der App', () => {
  it.each([
    ['win32', true],
    ['linux', true],
    ['darwin', false]
  ] as const)('%s: App beendet sich beim letzten Fenster: %s', (platform, quits) => {
    expect(quitsWhenAllClosed(platform)).toBe(quits)
    const { app, deps } = setup(platform)
    app.emit('window-all-closed')
    expect(deps.requestQuit).toHaveBeenCalledTimes(quits ? 1 : 0)
  })

  it('zeigt bei „activate“ ohne Fenster die Startseite, sonst nichts', () => {
    expect(showsStartOnActivate(0)).toBe(true)
    expect(showsStartOnActivate(1)).toBe(false)
    const none = setup('darwin', 0)
    none.app.emit('activate')
    expect(none.deps.showStartWindow).toHaveBeenCalledOnce()
    const some = setup('darwin', 2)
    some.app.emit('activate')
    expect(some.deps.showStartWindow).not.toHaveBeenCalled()
  })

  it('öffnet bei „activate“ kein Fenster, solange das Beenden läuft (app-rahmen/37)', () => {
    const { app, deps } = setup('darwin', 0, true)
    app.emit('activate')
    expect(deps.showStartWindow).not.toHaveBeenCalled()
  })

  it('ein anderes Ereignis löst nichts aus', () => {
    const { app, deps } = setup('darwin')
    app.emit('window-all-closed')
    expect(deps.showStartWindow).not.toHaveBeenCalled()
    app.emit('activate')
    expect(deps.requestQuit).not.toHaveBeenCalled()
  })
})
