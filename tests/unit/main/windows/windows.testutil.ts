import { jsonWindowProfile } from '@src/main/adapters/app-data/window-profile'
import type { Mock } from 'vitest'
import { vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createFakeWindow, type FakeWindow } from '../../fake-window'
import { fakeAppData } from '@tests/fakes/app-data'
import type { PlatformId } from '@src/main/ports/host-platform'
import type { AppWindows } from '@src/main/windows/windows'
import type { EventSink } from '@src/main/ports/event-sink'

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
export const appData = jsonWindowProfile(fakeAppData(), { error: vi.fn() }).bounds
export const dialog = { message: vi.fn() }
/** Die Rückfrage vor dem Schließen, ersetzt; der Zusammenbau reicht sie (architecture/94). */
export const leave = { askToLeave: vi.fn(), stillAllowed: vi.fn(() => true), closed: vi.fn() }
/** Die Rückfrage nach Shells mit laufendem Programm (terminal/44), ersetzt; ohne solche `true`. */
export const mayCloseShells = vi.fn(async (_page: unknown) => true)
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
export const scopes = createConnectionScopes(vi.fn())

/** Die gewählte Sprache der App; ein Test stellt sie mit `mockReturnValue` um. */
export const chosenLanguage = vi.fn((): 'de' | 'en' => 'de')

/** Das Protokoll, das der Zusammenbau sonst reicht. */
export const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
/** Die Bildschirme, wie `AppShell.workAreas` sie meldet. */
export const workAreas = [{ x: 0, y: 0, width: 1920, height: 1040 }]

/** Ob der Hinweis beim ersten Verbergen schon kam (Einstellung `closeHintShown`, app-rahmen/79). */
export const closeHint = {
  done: false,
  shown: vi.fn(() => closeHint.done),
  remember: vi.fn(() => (closeHint.done = true))
}

/**
 * Lädt die Fenster, wie der Zusammenbau sie anlegt, für das System `host`. `quitting` sagt, ob der
 * Ablauf zum Beenden die Rückfrage hinter sich hat (`app/quit-flow.ts`); `hides`, ob Schließen das
 * Fenster verbirgt (ADR 0025, app-rahmen/79), ohne Angabe wie vorher nicht.
 */
export function loaderFor(electron: ElectronFake, quitting: () => boolean, hides: () => boolean = () => false) {
  return async function load(
    host: PlatformId = 'win32',
    onEnvironmentOpen = () => ({ dispose() {} }),
    events?: Pick<EventSink, 'publish'>
  ): Promise<Windows> {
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
        bounds: appData,
        language: { chosenLanguage },
        dialog,
        scopeOf: scopes.scopeOf,
        leave,
        mayCloseShells,
        onEnvironmentOpen,
        events,
        log,
        workAreas: () => workAreas,
        quitting,
        hidesOnClose: hides,
        closeHint
      })
    }
  }
}

export const environment = { path: absolutePath('/a/nordlicht'), name: 'nordlicht' }
