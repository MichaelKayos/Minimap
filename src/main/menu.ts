import { mkdir } from 'node:fs/promises'
import { app, BrowserWindow, Menu, shell, type BaseWindow } from 'electron'
import type { EventEntry } from '../shared/contract/define'
import { newSession } from '../shared/contract/new-session'
import { search } from '../shared/contract/search'
import { go } from '../shared/contract/go'
import { chooseEnvironment } from './open-environment'
import { publish } from './ipc/publish'
import {
  diagnosticFolder,
  diagnosticsRecording,
  startDiagnostics,
  stopDiagnostics
} from './diagnostics'
import { showMessage } from './message-box'
import type { PlatformId } from './ports/host-platform'
import { environmentWindowContents, showStartWindow } from './windows'
import { logError } from './logger'
import { languageSetting, onLanguageChanged, setLanguageSetting } from './language'
import { messages } from './messages'
import { ENVIRONMENT_ONLY, menuTemplate } from './menu-template'
import { app as appContract } from '../shared/contract/app'

/** Nur ein Umgebungs-Fenster hört darauf. */
function request(window: BaseWindow | undefined, entry: EventEntry<void>): void {
  if (window instanceof BrowserWindow) publish(window.webContents, entry, undefined)
}

/** Zeigt das Fenster vorn eine Umgebung? Ohne Fenster vorn bleibt alles an. */
function focusedIsEnvironment(): boolean {
  const focused = BrowserWindow.getFocusedWindow()
  if (!focused) return true
  return environmentWindowContents().some(({ contents }) => contents === focused.webContents)
}

/** Die Einträge einer Umgebung sind im Fenster der Startseite aus (U14). */
function updateEnvironmentItems(): void {
  const menu = Menu.getApplicationMenu()
  const enabled = focusedIsEnvironment()
  for (const id of ENVIRONMENT_ONLY) {
    const item = menu?.getMenuItemById(id)
    if (item) item.enabled = enabled
  }
}

async function changeDiagnostics(host: PlatformId, record: boolean): Promise<void> {
  const menu = Menu.getApplicationMenu()
  const start = menu?.getMenuItemById('diagnostics-start')
  const stop = menu?.getMenuItemById('diagnostics-stop')
  if (start) start.enabled = false
  if (stop) stop.enabled = false
  try {
    if (record) await startDiagnostics(host)
    else await stopDiagnostics()
  } catch (error) {
    logError(record ? 'diagnostics.start' : 'diagnostics.stop', error)
    void showMessage(BrowserWindow.getFocusedWindow(), {
      type: 'error',
      message: record ? messages().dialogs.diagnostics.startFailed : messages().dialogs.diagnostics.stopFailed
    })
  } finally {
    // Neu holen: Ein Wechsel der Sprache kann das Menü inzwischen neu gebaut haben.
    const latest = Menu.getApplicationMenu()
    const started = latest?.getMenuItemById('diagnostics-start')
    const stopped = latest?.getMenuItemById('diagnostics-stop')
    if (started) started.enabled = !diagnosticsRecording()
    if (stopped) stopped.enabled = diagnosticsRecording()
  }
}

async function showDiagnosticFolder(): Promise<void> {
  try {
    const directory = diagnosticFolder()
    await mkdir(directory, { recursive: true })
    const error = await shell.openPath(directory)
    if (error) throw new Error(error)
  } catch (error) {
    logError('diagnostics.open-folder', error)
    void showMessage(BrowserWindow.getFocusedWindow(), {
      type: 'error',
      message: messages().dialogs.diagnostics.folderFailed
    })
  }
}

function buildMenu(host: PlatformId): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      menuTemplate(host, {
        newSession: (window) => request(window, newSession.requested),
        newSessionDialog: (window) => request(window, newSession.dialogRequested),
        fileSearch: (window) => request(window, search.requested),
        openFolder: (window) => {
          const origin = window instanceof BrowserWindow ? window : null
          chooseEnvironment(origin).catch((error: unknown) => logError('menu.open-folder', error))
        },
        go: (window, command) => {
          if (window instanceof BrowserWindow) publish(window.webContents, go.requested, command)
        },
        startPage: showStartWindow,
        startDiagnostics: () => void changeDiagnostics(host, true),
        stopDiagnostics: () => void changeDiagnostics(host, false),
        openDiagnosticFolder: () => void showDiagnosticFolder(),
        setLanguage: setLanguageSetting
      }, {
        messages: messages(),
        language: languageSetting(),
        recording: diagnosticsRecording(),
        inEnvironment: focusedIsEnvironment()
      })
    )
  )
}

/** Baut das Menü und baut es neu, sobald sich die Sprache ändert. Die Fenster erfahren es auch. */
export function installMenu(host: PlatformId): void {
  buildMenu(host)
  // Erst nach dem Anlegen: Das Fenster einer Umgebung ist dann als solches bekannt.
  app.on('browser-window-focus', () => setImmediate(updateEnvironmentItems))
  onLanguageChanged((language) => {
    buildMenu(host)
    for (const window of BrowserWindow.getAllWindows()) {
      publish(window.webContents, appContract.languageChanged, language)
    }
  })
}
