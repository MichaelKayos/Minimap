import { mkdir } from 'node:fs/promises'
import { BrowserWindow, Menu, shell, type BaseWindow } from 'electron'
import { channels } from '../shared/channels'
import {
  diagnosticFolder,
  diagnosticsRecording,
  logDiagnosticError,
  startDiagnostics,
  stopDiagnostics
} from './diagnostics'
import { showMessage } from './message-box'
import { platform } from './platform'
import { showStartWindow } from './windows'

/** Nur ein Umgebungs-Fenster hört darauf. */
function send(window: BaseWindow | undefined, channel: string): void {
  if (window instanceof BrowserWindow) window.webContents.send(channel)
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
    logDiagnosticError(record ? 'diagnostics.start' : 'diagnostics.stop', error)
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
    logDiagnosticError('diagnostics.open-folder', error)
    void showMessage(BrowserWindow.getFocusedWindow(), {
      type: 'error',
      message: 'Der Diagnoseordner ließ sich nicht öffnen.'
    })
  }
}

/**
 * Das Standard-Menü, ergänzt um „Neue Session“, mit und ohne Dialog, „Datei
 * suchen“ und „Startseite“. Diese schließt sich, sobald eine Umgebung offen ist. Ohne den
 * letzten Eintrag käme man dann nicht zu ihr zurück.
 */
export function installMenu(): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      {
        label: 'File',
        submenu: [
          {
            label: 'Neue Session',
            accelerator: platform.menuShortcut('N'),
            click: (_item, window) => send(window, channels.newSessionRequested)
          },
          {
            label: 'Neue Session mit Optionen …',
            accelerator: platform.menuShortcut('Shift+N'),
            click: (_item, window) => send(window, channels.newSessionDialogRequested)
          },
          {
            label: 'Datei suchen …',
            accelerator: platform.menuShortcut('P'),
            click: (_item, window) => send(window, channels.fileSearchRequested)
          },
          { label: 'Startseite', click: showStartWindow },
          { type: 'separator' },
          { role: 'close' }
        ]
      },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      {
        label: 'Diagnose',
        submenu: [
          { id: 'diagnostics-start', label: 'Performance-Aufzeichnung starten', click: () => void changeDiagnostics(true) },
          { id: 'diagnostics-stop', label: 'Aufzeichnung speichern', enabled: false, click: () => void changeDiagnostics(false) },
          { type: 'separator' },
          { label: 'Diagnoseordner öffnen', click: () => void showDiagnosticFolder() }
        ]
      },
      { role: 'windowMenu' }
    ])
  )
}
