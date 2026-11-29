import { BrowserWindow, Menu, type BaseWindow } from 'electron'
import { channels } from '../shared/channels'
import { platform } from './platform'
import { showStartWindow } from './windows'

/** Nur ein Umgebungs-Fenster hört darauf. */
function send(window: BaseWindow | undefined, channel: string): void {
  if (window instanceof BrowserWindow) window.webContents.send(channel)
}

/**
 * Das Standard-Menü, ergänzt um „Neue Session“, mit und ohne Dialog, und
 * „Startseite“. Ohne den letzten Eintrag käme man nicht zurück, wenn die
 * Startseite zu ist und noch eine Umgebung offen ist.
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
