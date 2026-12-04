import { mkdir } from 'node:fs/promises'
import { BrowserWindow, Menu, shell, type BaseWindow } from 'electron'
import type { EventEntry } from '../shared/contract/define'
import { newSession } from '../shared/contract/new-session'
import { search } from '../shared/contract/search'
import { publish } from './ipc/publish'
import {
  diagnosticFolder,
  diagnosticsRecording,
  startDiagnostics,
  stopDiagnostics
} from './diagnostics'
import { showMessage } from './message-box'
import type { PlatformId } from './ports/host-platform'
import { showStartWindow } from './windows'
import { logError } from './logger'
import { languageSetting, onLanguageChanged, setLanguageSetting } from './language'
import { messages } from './messages'
import { menuTemplate } from './menu-template'
import { app as appContract } from '../shared/contract/app'

/** Nur ein Umgebungs-Fenster hört darauf. */
function request(window: BaseWindow | undefined, entry: EventEntry<void>): void {
  if (window instanceof BrowserWindow) publish(window.webContents, entry, undefined)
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
        startPage: showStartWindow,
        startDiagnostics: () => void changeDiagnostics(host, true),
        stopDiagnostics: () => void changeDiagnostics(host, false),
        openDiagnosticFolder: () => void showDiagnosticFolder(),
        setLanguage: setLanguageSetting
      }, { messages: messages(), language: languageSetting(), recording: diagnosticsRecording() })
    )
  )
}

/** Baut das Menü und baut es neu, sobald sich die Sprache ändert. Die Fenster erfahren es auch. */
export function installMenu(host: PlatformId): void {
  buildMenu(host)
  onLanguageChanged((language) => {
    buildMenu(host)
    for (const window of BrowserWindow.getAllWindows()) {
      publish(window.webContents, appContract.languageChanged, language)
    }
  })
}
