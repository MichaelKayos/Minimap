/**
 * Fakes für Electrons `BrowserWindow` und `WebContents` in Tests des
 * Hauptprozesses. Beide sind `EventEmitter`s, die Aufrufe als `vi.fn()` merken;
 * Ereignisse wie `focus`, `close`, `closed` oder `destroyed` löst der Test mit
 * `emit` aus. `destroy()` ahmt nach, wie Electron ein Fenster beendet.
 *
 * Wo `BrowserWindow` erwartet wird, gibt `asWindow` das Fake mit dem richtigen
 * Typ weiter. Wo die Seite eines Fensters als Verbindung erwartet wird, gibt
 * `asContents` die Hülle des Adapters um das Fake (architecture/112).
 */
import { EventEmitter } from 'node:events'
import type { BrowserWindow, Rectangle } from 'electron'
import { vi } from 'vitest'
import { pageOf, type ElectronPage, type PageContents } from '@src/main/adapters/electron/window-connection'

export interface FakeWebContents extends EventEmitter {
  id: number
  send: ReturnType<typeof vi.fn<(channel: string, ...args: unknown[]) => void>>
  reload: ReturnType<typeof vi.fn<() => void>>
  setWindowOpenHandler: ReturnType<typeof vi.fn<(handler: unknown) => void>>
  openDevTools: ReturnType<typeof vi.fn<() => void>>
  isDestroyed(): boolean
  isCrashed(): boolean
  isLoading(): boolean
  getURL(): string
  /** Zustand, den ein Test setzt. */
  url: string
  loading: boolean
  crashed: boolean
  destroyed: boolean
  /** Wie Electron: meldet `destroyed` und danach ist der Inhalt weg. */
  destroy(): void
}

export interface FakeWindow extends EventEmitter {
  id: number
  webContents: FakeWebContents
  title: string
  bounds: Rectangle
  normalBounds: Rectangle
  focused: boolean
  maximized: boolean
  destroyed: boolean
  /** Sichtbar, bis `hide` es verbirgt; `show` zeigt es wieder. */
  visible: boolean
  isDestroyed(): boolean
  isFocused(): boolean
  isMaximized(): boolean
  getBounds(): Rectangle
  getNormalBounds(): Rectangle
  setBounds: ReturnType<typeof vi.fn<(bounds: Partial<Rectangle>) => void>>
  getTitle(): string
  setTitle: ReturnType<typeof vi.fn<(title: string) => void>>
  /** Wie Electron: setzt den Fokus und meldet `focus`. */
  focus: ReturnType<typeof vi.fn<() => void>>
  show: ReturnType<typeof vi.fn<() => void>>
  hide: ReturnType<typeof vi.fn<() => void>>
  isVisible(): boolean
  isFullScreen(): boolean
  setFullScreen: ReturnType<typeof vi.fn<(flag: boolean) => void>>
  /** Wie Electron: meldet `close`, dann `closed`, und das Fenster ist zerstört. */
  close: ReturnType<typeof vi.fn<() => void>>
  /** Zerstört das Fenster ohne `close`. */
  destroy(): void
  flashFrame: ReturnType<typeof vi.fn<(flash: boolean) => void>>
  setProgressBar: ReturnType<typeof vi.fn<(progress: number, options?: { mode: string }) => void>>
  setOverlayIcon: ReturnType<typeof vi.fn<(icon: unknown, description: string) => void>>
  /** Wie `AppWindow.setAttentionDot` (Port `app-windows.ts`). */
  setAttentionDot: ReturnType<typeof vi.fn<(description: string | null) => void>>
}

let nextId = 1

export function createFakeWebContents(
  fields: Partial<Pick<FakeWebContents, 'url' | 'loading' | 'crashed'>> = {}
): FakeWebContents {
  const contents = new EventEmitter() as FakeWebContents
  Object.assign(contents, {
    id: nextId++,
    url: '',
    loading: false,
    crashed: false,
    destroyed: false,
    ...fields,
    send: vi.fn(),
    reload: vi.fn(),
    setWindowOpenHandler: vi.fn(),
    openDevTools: vi.fn(),
    isDestroyed: () => contents.destroyed,
    isCrashed: () => contents.crashed,
    isLoading: () => contents.loading,
    getURL: () => contents.url,
    destroy: () => {
      if (contents.destroyed) return
      contents.destroyed = true
      contents.emit('destroyed')
    }
  })
  return contents
}

export function createFakeWindow(
  fields: Partial<Pick<FakeWindow, 'title' | 'bounds' | 'normalBounds' | 'focused' | 'maximized'>> = {}
): FakeWindow {
  const window = new EventEmitter() as FakeWindow
  const bounds = fields.bounds ?? { x: 0, y: 0, width: 1200, height: 800 }
  const webContents = createFakeWebContents()
  Object.assign(window, {
    id: nextId++,
    webContents,
    title: '',
    focused: false,
    maximized: false,
    destroyed: false,
    visible: true,
    ...fields,
    bounds,
    normalBounds: fields.normalBounds ?? bounds,
    isDestroyed: () => window.destroyed,
    isFocused: () => window.focused,
    isMaximized: () => window.maximized,
    getBounds: () => window.bounds,
    getNormalBounds: () => window.normalBounds,
    setBounds: vi.fn((next: Partial<Rectangle>) => {
      window.bounds = { ...window.bounds, ...next }
    }),
    getTitle: () => window.title,
    setTitle: vi.fn((title: string) => {
      window.title = title
    }),
    focus: vi.fn(() => {
      window.focused = true
      window.emit('focus')
    }),
    show: vi.fn(() => {
      window.visible = true
    }),
    hide: vi.fn(() => {
      window.visible = false
      window.focused = false
    }),
    isVisible: () => window.visible,
    isFullScreen: () => false,
    setFullScreen: vi.fn(),
    close: vi.fn(() => {
      window.emit('close')
      window.destroy()
      window.emit('closed')
    }),
    destroy: () => {
      if (window.destroyed) return
      window.destroyed = true
      webContents.destroy()
    },
    flashFrame: vi.fn(),
    setProgressBar: vi.fn(),
    setOverlayIcon: vi.fn(),
    setAttentionDot: vi.fn()
  })
  return window
}

/** Das Fake dort, wo ein `BrowserWindow` erwartet wird. */
export const asWindow = (window: FakeWindow): BrowserWindow => window as unknown as BrowserWindow

/** Das Fake als Verbindung des Fensters, wie der Adapter sie aus `WebContents` macht (architecture/112). */
export const asContents = (contents: FakeWebContents): ElectronPage => pageOf(contents as unknown as PageContents)
