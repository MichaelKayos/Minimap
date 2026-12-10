import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../src/shared/session'
import { useLanguage } from '../../../../src/shared/i18n/current'
import { session as buildSession } from '../../builders'
import { createFakeWindow, type FakeWindow } from '../../fake-window'
import { createAttention } from '../../../../src/main/windows/attention-window'
import { createWindowTitles } from '../../../../src/main/windows/window-title'

/** Je Fall neu: Die Zahlen je Fenster gehören zum Objekt des Zusammenbaus (technik/170). */
let showAttention: ReturnType<typeof createAttention>['showAttention']

const session = (id: string, status: Session['status']): Session => buildSession({ id, status })
/** Das Protokoll, das die Fenster sonst reichen. */
const log = { error: vi.fn(), info: vi.fn() }
/** Das Dock des Systems (`WindowHost.setDock`): Plakette und ob es springt. */
const dock = vi.fn<(badge: string, bounce: boolean) => void>()
const parts = { dock, log }

const opened: FakeWindow[] = []
const newWindow = (fields?: Parameters<typeof createFakeWindow>[0]): FakeWindow => {
  const window = createFakeWindow(fields)
  opened.push(window)
  return window
}

beforeEach(() => {
  ;({ showAttention } = createAttention(createWindowTitles()))
  vi.clearAllMocks()
  useLanguage('de')
})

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
      parts
    )
    expect(window.title).toBe('(1) Nordlicht – Minimap')
    expect(window.setAttentionDot).toHaveBeenCalledWith(expect.any(String))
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
        parts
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
    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'running')], parts)
    expect(window.flashFrame).not.toHaveBeenCalled()

    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'needs-you')], parts)
    expect(window.flashFrame).toHaveBeenCalledExactlyOnceWith(true)

    window.focus()
    expect(window.flashFrame).toHaveBeenLastCalledWith(false)
  })

  it('blinkt nicht, wenn das Fenster den Fokus hat, und nimmt die Plakette zurück, wenn nichts wartet', () => {
    const window = newWindow({ focused: true })
    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'running')], parts)
    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'needs-you')], parts)
    expect(window.flashFrame).not.toHaveBeenCalled()

    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'free')], parts)
    expect(window.setAttentionDot).toHaveBeenLastCalledWith(null)
    expect(window.title).toBe('Nordlicht – Minimap')
  })

  it('tut nichts mit einem zerstörten Fenster', () => {
    const window = newWindow()
    window.destroy()
    showAttention('win32', window.webContents.id, window, 'Nordlicht', [session('a', 'needs-you')], parts)
    expect(window.setTitle).not.toHaveBeenCalled()
  })
})

describe('Aufmerksamkeit am Fenster (macOS)', () => {
  it('Windows und Linux haben kein Dock', () => {
    const window = newWindow()
    showAttention('win32', window.webContents.id, window, 'Eins', [session('a', 'running')], parts)
    showAttention('linux', window.webContents.id, window, 'Eins', [session('a', 'needs-you')], parts)
    expect(dock).not.toHaveBeenCalled()
  })

  it('lässt das Dock springen und zählt über alle Fenster; beim Schließen zählt das Fenster nicht mehr', () => {
    const one = newWindow()
    const two = newWindow()
    showAttention('darwin', one.webContents.id, one, 'Eins', [session('a', 'running')], parts)
    showAttention('darwin', one.webContents.id, one, 'Eins', [session('a', 'needs-you')], parts)
    expect(dock).toHaveBeenLastCalledWith('1', true)

    showAttention('darwin', two.webContents.id, two, 'Zwei', [session('b', 'needs-you')], parts)
    // Die erste Liste eines Fensters lässt nichts springen, sie zählt nur.
    expect(dock).toHaveBeenLastCalledWith('2', false)

    one.close()
    expect(dock).toHaveBeenLastCalledWith('1', false)
    expect(one.flashFrame).not.toHaveBeenCalled()
  })
})
