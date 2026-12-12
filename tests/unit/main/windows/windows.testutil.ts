import type { Mock } from 'vitest'
import { vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createWindowScopes } from '@src/main/page/window-scope'
import { createFakeWindow, type FakeWindow } from '../../fake-window'
import type { AppData } from '@src/main/ports/app-data'
import type { PlatformId } from '@src/main/ports/host-platform'
import type { AppWindows } from '@src/main/windows/windows'

// Gemeinsamer Aufbau der Tests der Fenster (windows*.test.ts). Die Mocks stehen in jeder Testdatei,
// weil vi.mock nur dort vor die Importe gehoben wird; ihr Gerüst baut `electronModule`.

/** Was die Testdatei in `vi.hoisted` über Electron führt: alle Fenster, die `new BrowserWindow` seit dem letzten Test gebaut hat. */
export type ElectronFake = {
  created: unknown[]
  options: unknown[]
  focused: unknown
  zoomFactor: number
  openExternal: Mock
  app: { isPackaged: boolean }
  protocol: { registerSchemesAsPrivileged: Mock; handle: Mock }
}

/** Das Modul `electron` für `vi.mock`, über dem nachgebauten `BrowserWindow`. */
export function electronModule(electron: ElectronFake) {
  class BrowserWindow {
    static getFocusedWindow = () => electron.focused
    static getAllWindows = () => electron.created
    static fromWebContents = (contents: unknown) =>
      electron.created.find((window) => (window as FakeWindow).webContents === contents)
    constructor(options: unknown) {
      electron.options.push(options)
      const window = Object.assign(createFakeWindow(), {
        minimized: false,
        isMinimized() {
          return this.minimized
        },
        restore: vi.fn(function (this: { minimized: boolean }) {
          this.minimized = false
        }),
        maximize: vi.fn(),
        loadURL: vi.fn(() => Promise.resolve()),
        setTitleBarOverlay: vi.fn()
      })
      Object.assign(window.webContents, { getZoomFactor: () => electron.zoomFactor })
      electron.created.push(window)
      return window as unknown as BrowserWindow
    }
  }
  return {
    app: electron.app,
    BrowserWindow,
    shell: { openExternal: electron.openExternal },
    protocol: electron.protocol,
    // Für den Punkt am Fenster (`attention-window.ts`).
    nativeImage: { createFromBitmap: () => ({}) }
  }
}

export type Windows = typeof import('@src/main/adapters/electron/windows') & AppWindows
export const appData = {} as AppData
export const dialog = { message: vi.fn() }
/** Die Rückfrage vor dem Schließen, ersetzt; der Zusammenbau reicht sie (technik/170). */
export const leave = { askToLeave: vi.fn() }
/** Die Rückfrage nach Shells mit laufendem Programm (terminal/44), ersetzt; ohne solche `true`. */
export const mayCloseShells = vi.fn(async (_page: unknown) => true)
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
export const scopes = createWindowScopes(vi.fn())

/** Das Protokoll, das der Zusammenbau sonst reicht. */
export const log = { error: vi.fn(), info: vi.fn() }
/** Die Bildschirme, wie `AppShell.workAreas` sie meldet. */
export const workAreas = [{ x: 0, y: 0, width: 1920, height: 1040 }]

/**
 * Lädt die Fenster, wie der Zusammenbau sie anlegt, für das System `host`. `quitting` sagt, ob der
 * Ablauf zum Beenden die Rückfrage hinter sich hat (`app/quit-flow.ts`).
 */
export function loaderFor(electron: ElectronFake, quitting: () => boolean) {
  return async function load(host: PlatformId = 'win32'): Promise<Windows> {
    const adapter = await import('@src/main/adapters/electron/windows')
    const { createWindows } = await import('@src/main/windows/windows')
    const native = adapter.electronWindowHost({ host, packaged: electron.app.isPackaged, log })
    return {
      ...adapter,
      ...createWindows(native, {
        host,
        appFiles: {
          info: () => ({ version: '1', packaged: electron.app.isPackaged, runtime: '1' }),
          bundled: (...parts: string[]) => ['C:/repo', ...parts].join('/'),
          logFolder: () => 'C:/Users/x/AppData/Roaming/Minimap/logs'
        },
        appData,
        language: { chosenLanguage: () => 'de' },
        dialog,
        scopeOf: scopes.scopeOf,
        leave,
        mayCloseShells,
        log,
        workAreas: () => workAreas,
        quitting
      })
    }
  }
}

export const environment = { path: absolutePath('/a/nordlicht'), name: 'nordlicht' }
