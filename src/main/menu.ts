import { BrowserWindow, Menu, type BaseWindow } from 'electron'
import { channels } from '../shared/channels'
import { platform } from './platform'
import { showStartWindow } from './windows'

/** Nur ein Umgebungs-Fenster hört darauf. */
function requestNewSession(window: BaseWindow | undefined): void {
  if (window instanceof BrowserWindow) window.webContents.send(channels.newSessionRequested)
}

/**
 * Das Standard-Menü, ergänzt um „Neue Session“ und „Startseite“. Ohne den
 * zweiten Eintrag käme man nicht zurück, wenn die Startseite zu ist und noch
 * eine Umgebung offen ist.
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
            click: (_item, window) => requestNewSession(window)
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
