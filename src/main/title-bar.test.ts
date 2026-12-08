import type { BrowserWindow, WebContents } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({
  windows: [] as unknown[],
  popup: vi.fn(),
  menu: true
}))

vi.mock('electron', () => ({
  BrowserWindow: {
    getAllWindows: () => electron.windows,
    fromWebContents: (contents: unknown) =>
      electron.windows.find((window) => (window as { webContents: unknown }).webContents === contents) ?? null
  },
  Menu: { getApplicationMenu: () => (electron.menu ? { popup: electron.popup } : null) }
}))

const { changeZoom, fitTitleBarOverlay, frameOptions, nextZoomLevel, overlayHeight, showAppMenu } = await import('./title-bar')

/** Ein Fenster mit Zoom wie in Electron: Faktor 1,2 hoch Stufe. */
function fakeWindow(level = 0) {
  const contents = {
    level,
    getZoomLevel() {
      return this.level
    },
    setZoomLevel(next: number) {
      this.level = next
    },
    getZoomFactor() {
      return 1.2 ** this.level
    }
  }
  return { webContents: contents, destroyed: false, isDestroyed() { return this.destroyed }, setTitleBarOverlay: vi.fn() }
}

beforeEach(() => {
  electron.windows.length = 0
  electron.popup.mockClear()
  electron.menu = true
})

describe('Optionen des Rahmens', () => {
  it('Windows und Linux: Fensterknöpfe über `titleBarOverlay` in den Farben der App', () => {
    for (const host of ['win32', 'linux'] as const) {
      expect(frameOptions(host)).toEqual({
        titleBarStyle: 'hidden',
        titleBarOverlay: { color: '#15191f', symbolColor: '#a4afbf', height: 40 }
      })
    }
  })

  it('macOS: die Ampel mittig in der Zeile, keine Fensterknöpfe', () => {
    expect(frameOptions('darwin')).toEqual({ titleBarStyle: 'hidden', trafficLightPosition: { x: 14, y: 13 } })
  })
})

describe('Zoom und Höhe der Fensterknöpfe', () => {
  it('rechnet die Höhe mit dem Zoom, gerundet', () => {
    expect(overlayHeight(1)).toBe(40)
    expect(overlayHeight(1.2 ** 3)).toBe(69)
    expect(overlayHeight(1.2 ** -1)).toBe(33)
  })

  it('zoomt in halben Stufen wie die Rollen von Electron; „Originalgröße“ auf 0', () => {
    expect(nextZoomLevel(0, 'in')).toBe(0.5)
    expect(nextZoomLevel(0.5, 'out')).toBe(0)
    expect(nextZoomLevel(3, 'reset')).toBe(0)
  })

  it('passt die Knöpfe an, nur unter Windows und Linux und nur offene Fenster', () => {
    const window = fakeWindow(3)
    fitTitleBarOverlay('win32', window as unknown as BrowserWindow)
    expect(window.setTitleBarOverlay).toHaveBeenCalledWith({ height: 69 })
    fitTitleBarOverlay('darwin', window as unknown as BrowserWindow)
    window.destroyed = true
    fitTitleBarOverlay('linux', window as unknown as BrowserWindow)
    expect(window.setTitleBarOverlay).toHaveBeenCalledOnce()
  })

  it('zoomt das Fenster und passt die Knöpfe aller Fenster an', () => {
    const zoomed = fakeWindow()
    const other = fakeWindow()
    electron.windows.push(zoomed, other)
    for (let step = 0; step < 6; step++) changeZoom('win32', zoomed as unknown as BrowserWindow, 'in')
    expect(zoomed.webContents.level).toBe(3)
    expect(zoomed.setTitleBarOverlay).toHaveBeenLastCalledWith({ height: 69 })
    expect(other.setTitleBarOverlay).toHaveBeenCalledTimes(6)
    changeZoom('win32', zoomed as unknown as BrowserWindow, 'reset')
    expect(zoomed.webContents.level).toBe(0)
    expect(zoomed.setTitleBarOverlay).toHaveBeenLastCalledWith({ height: 40 })
  })
})

describe('App-Menü als Popup (☰ und Alt allein)', () => {
  it('öffnet das Menü an der Stelle, in Pixeln des Fensters', () => {
    const window = fakeWindow(1)
    electron.windows.push(window)
    showAppMenu('win32', window.webContents as unknown as WebContents, { x: 6, y: 35 })
    expect(electron.popup).toHaveBeenCalledWith({ window, x: 7, y: 42 })
  })

  it('unter macOS, ohne Fenster oder ohne Menü geschieht nichts', () => {
    const window = fakeWindow()
    electron.windows.push(window)
    showAppMenu('darwin', window.webContents as unknown as WebContents, { x: 0, y: 40 })
    showAppMenu('win32', {} as WebContents, { x: 0, y: 40 })
    electron.menu = false
    showAppMenu('linux', window.webContents as unknown as WebContents, { x: 0, y: 40 })
    expect(electron.popup).not.toHaveBeenCalled()
  })
})
