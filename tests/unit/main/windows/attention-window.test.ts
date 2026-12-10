import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../src/shared/session'
import { useLanguage } from '../../../../src/shared/i18n/current'
import { session as buildSession } from '../../builders'
import { createFakeWindow, type FakeWindow } from '../../fake-window'

const dock = vi.hoisted(() => ({ bounce: vi.fn(), setBadge: vi.fn() }))
vi.mock('electron', () => ({
  app: { dock },
  BrowserWindow: class {},
  nativeImage: { createFromBitmap: vi.fn(() => ({})) }
}))

import { showAttention } from '../../../../src/main/windows/attention-window'

const session = (id: string, status: Session['status']): Session => buildSession({ id, status })
/** Das Protokoll, das die Fenster sonst reichen. */
const log = { error: vi.fn(), info: vi.fn() }

const opened: FakeWindow[] = []
const newWindow = (fields?: Parameters<typeof createFakeWindow>[0]): FakeWindow => {
  const window = createFakeWindow(fields)
  opened.push(window)
  return window
}

beforeEach(() => {
  vi.clearAllMocks()
  useLanguage('de')
})

// Das Modul zählt die Fenster über Tests hinweg; Schließen nimmt sie wieder heraus.
afterEach(() => {
  opened.splice(0).forEach((window) => window.close())
})

describe('Aufmerksamkeit am Fenster (Windows)', () => {
  it('setzt den Titel mit der Zahl der wartenden Sessions und die Plakette', () => {
    const window = newWindow()
    showAttention(
      'win32',
      window.webContents.id,
      window,
      'Nordlicht',
      [session('a', 'needs-you'), session('b', 'running')],
      log
    )
    expect(window.title).toBe('(1) Nordlicht – Minimap')
    expect(window.setOverlayIcon).toHaveBeenCalledWith(expect.anything(), expect.any(String))
  })

  it('zeigt den Titel bei 0, 1, 2 und wieder 0 wartenden Sessions', () => {
    const window = newWindow()
    const titleAfter = (waiting: number): string => {
      const sessions = Array.from({ length: waiting }, (_, index) => session(`s${index}`, 'needs-you'))
      showAttention(
        'win32',
        window.webContents.id,
        window,
        'Nordlicht',
        [session('ruhig', 'running'), ...sessions],
        log
      )
      return window.title
    }
    expect([titleAfter(0), titleAfter(1), titleAfter(2), titleAfter(0)]).toEqual([
      'Nordlicht – Minimap',
      '(1) Nordlicht – Minimap',
      '(2) Nordlicht – Minimap',
      'Nordlicht – Minimap'
    ])
  })

  it('blinkt, wenn eine weitere Session wartet und das Fenster keinen Fokus hat, bis es ihn bekommt', () => {
    const window = newWindow()
    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'running')], log)
    expect(window.flashFrame).not.toHaveBeenCalled()

    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'needs-you')], log)
    expect(window.flashFrame).toHaveBeenCalledExactlyOnceWith(true)

    window.focus()
    expect(window.flashFrame).toHaveBeenLastCalledWith(false)
  })

  it('blinkt nicht, wenn das Fenster den Fokus hat, und nimmt die Plakette zurück, wenn nichts wartet', () => {
    const window = newWindow({ focused: true })
    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'running')], log)
    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'needs-you')], log)
    expect(window.flashFrame).not.toHaveBeenCalled()

    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'free')], log)
    expect(window.setOverlayIcon).toHaveBeenLastCalledWith(null, '')
    expect(window.title).toBe('Nordlicht – Minimap')
  })

  it('tut nichts mit einem zerstörten Fenster', () => {
    const window = newWindow()
    window.destroy()
    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'needs-you')], log)
    expect(window.setTitle).not.toHaveBeenCalled()
  })
})

describe('Aufmerksamkeit am Fenster (macOS)', () => {
  it('lässt das Dock springen und zählt über alle Fenster; beim Schließen zählt das Fenster nicht mehr', () => {
    const one = newWindow()
    const two = newWindow()
    showAttention('darwin', one.webContents.id, one, 'Eins', [session('a', 'running')], log)
    showAttention('darwin', one.webContents.id, one, 'Eins', [session('a', 'needs-you')], log)
    expect(dock.bounce).toHaveBeenCalledWith('informational')
    expect(dock.setBadge).toHaveBeenLastCalledWith('1')

    showAttention('darwin', two.webContents.id, two, 'Zwei', [session('b', 'needs-you')], log)
    expect(dock.setBadge).toHaveBeenLastCalledWith('2')

    one.close()
    expect(dock.setBadge).toHaveBeenLastCalledWith('1')
    expect(one.flashFrame).not.toHaveBeenCalled()
  })
})
