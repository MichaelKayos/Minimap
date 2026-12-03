import { mkdir } from 'node:fs/promises'
import { BrowserWindow, Menu, shell, type BaseWindow } from 'electron'
import { channels } from '../shared/channels'
import type { EventEntry } from '../shared/contract/define'
import { newSession } from '../shared/contract/new-session'
import { publish } from './ipc/publish'
import {
  diagnosticFolder,
  diagnosticsRecording,
  startDiagnostics,
  stopDiagnostics
} from './diagnostics'
import { showMessage } from './message-box'
import { platform } from './platform'
import { showStartWindow } from './windows'
import { logError } from './logger'
import { menuTemplate } from './menu-template'

/** Nur ein Umgebungs-Fenster hört darauf. */
function send(window: BaseWindow | undefined, channel: string): void {
  if (window instanceof BrowserWindow) window.webContents.send(channel)
}

/** Nur ein Umgebungs-Fenster hört darauf. */
function request(window: BaseWindow | undefined, entry: EventEntry<void>): void {
  if (window instanceof BrowserWindow) publish(window.webContents, entry, undefined)
}

async function changeDiagnostics(record: boolean): Promise<void> {
  const menu = Menu.getApplicationMenu()
  const start = menu?.getMenuItemById('diagnostics-start')
  const stop = menu?.getMenuItemById('diagnostics-stop')
  if (start) start.enabled = false
  if (stop) stop.enabled = false
  try {
    if (record) await startDiagnostics()
    else await stopDiagnostics()
  } catch (error) {
    logError(record ? 'diagnostics.start' : 'diagnostics.stop', error)
    void showMessage(BrowserWindow.getFocusedWindow(), {
      type: 'error',
      message: record ? 'Die Aufzeichnung ließ sich nicht starten.' : 'Die Aufzeichnung ließ sich nicht vollständig speichern.'
    })
  } finally {
    if (start) start.enabled = !diagnosticsRecording()
    if (stop) stop.enabled = diagnosticsRecording()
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
      message: 'Der Diagnoseordner ließ sich nicht öffnen.'
    })
  }
}

export function installMenu(): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      menuTemplate(platform.id, (keys) => platform.menuShortcut(keys), {
        newSession: (window) => request(window, newSession.requested),
        newSessionDialog: (window) => request(window, newSession.dialogRequested),
        fileSearch: (window) => send(window, channels.fileSearchRequested),
        startPage: showStartWindow,
        startDiagnostics: () => void changeDiagnostics(true),
        stopDiagnostics: () => void changeDiagnostics(false),
        openDiagnosticFolder: () => void showDiagnosticFolder()
      })
    )
  )
}
