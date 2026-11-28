import { Menu } from 'electron'
import { showStartWindow } from './windows'

/**
 * Das Standard-Menü, ergänzt um „Startseite“. Ohne den Eintrag käme man nicht
 * zurück, wenn die Startseite zu ist und noch eine Umgebung offen ist.
 */
export function installMenu(): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      {
        label: 'File',
        submenu: [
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
