import { BrowserWindow, Menu, type BaseWindow } from 'electron'
import { channels } from '../shared/channels'
import { autoSaveOn, setAutoSave } from './auto-save'
import { platform } from './platform'
import { showStartWindow } from './windows'

/** Nur ein Umgebungs-Fenster hört darauf. */
function send(window: BaseWindow | undefined, channel: string): void {
  if (window instanceof BrowserWindow) window.webContents.send(channel)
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
          {
            label: 'Speichern',
            accelerator: platform.menuShortcut('S'),
            click: (_item, window) => send(window, channels.saveRequested)
          },
          {
            id: 'auto-save',
            label: 'Automatisch speichern',
            type: 'checkbox',
            checked: autoSaveOn(),
            click: (item) => setAutoSave(item.checked)
          },
          { label: 'Startseite', click: showStartWindow },
          { type: 'separator' },
          { role: 'close' }
        ]
      },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' }
    ])
  )
}
