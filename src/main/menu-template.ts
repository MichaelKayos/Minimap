/**
 * Das Menü der App, deutsch und je Plattform. Das App-Menü gibt es nur unter
 * macOS; unter Windows beendet „Datei → Beenden“ die App.
 *
 * Die Standard-Einträge kommen über ihre `role`, damit Kurzbefehle und
 * Verhalten von Electron bleiben. Nur der Name ist deutsch.
 */
import type { BaseWindow, MenuItemConstructorOptions } from 'electron'

export interface MenuActions {
  newSession(window: BaseWindow | undefined): void
  newSessionDialog(window: BaseWindow | undefined): void
  fileSearch(window: BaseWindow | undefined): void
  startPage(): void
  startDiagnostics(): void
  stopDiagnostics(): void
  openDiagnosticFolder(): void
}

const separator: MenuItemConstructorOptions = { type: 'separator' }

export function menuTemplate(
  host: 'darwin' | 'win32',
  shortcut: (keys: string) => string,
  actions: MenuActions
): MenuItemConstructorOptions[] {
  const mac = host === 'darwin'
  const appMenu: MenuItemConstructorOptions = {
    role: 'appMenu',
    label: 'Minimap',
    submenu: [
      { role: 'about', label: 'Über Minimap' },
      separator,
      { role: 'services', label: 'Dienste' },
      separator,
      { role: 'hide', label: 'Minimap ausblenden' },
      { role: 'hideOthers', label: 'Andere ausblenden' },
      { role: 'unhide', label: 'Alle einblenden' },
      separator,
      { role: 'quit', label: 'Minimap beenden' }
    ]
  }
  // Die Startseite schließt sich, sobald eine Umgebung offen ist. Ohne den
  // Eintrag „Startseite“ käme man dann nicht zu ihr zurück.
  const file: MenuItemConstructorOptions = {
    label: 'Datei',
    submenu: [
      {
        label: 'Neue Session',
        accelerator: shortcut('N'),
        click: (_item, window) => actions.newSession(window)
      },
      {
        label: 'Neue Session mit Optionen …',
        accelerator: shortcut('Shift+N'),
        click: (_item, window) => actions.newSessionDialog(window)
      },
      {
        label: 'Datei suchen …',
        accelerator: shortcut('P'),
        click: (_item, window) => actions.fileSearch(window)
      },
      { label: 'Startseite', click: () => actions.startPage() },
      separator,
      { role: 'close', label: 'Fenster schließen' },
      ...(mac ? [] : [{ role: 'quit', label: 'Beenden' } satisfies MenuItemConstructorOptions])
    ]
  }
  const edit: MenuItemConstructorOptions = {
    label: 'Bearbeiten',
    submenu: [
      { role: 'undo', label: 'Widerrufen' },
      { role: 'redo', label: 'Wiederholen' },
      separator,
      { role: 'cut', label: 'Ausschneiden' },
      { role: 'copy', label: 'Kopieren' },
      { role: 'paste', label: 'Einsetzen' },
      { role: 'selectAll', label: 'Alles auswählen' }
    ]
  }
  const view: MenuItemConstructorOptions = {
    label: 'Darstellung',
    submenu: [
      { role: 'reload', label: 'Neu laden' },
      { role: 'forceReload', label: 'Neu laden ohne Zwischenspeicher' },
      { role: 'toggleDevTools', label: 'Entwicklerwerkzeuge' },
      separator,
      { role: 'resetZoom', label: 'Originalgröße' },
      { role: 'zoomIn', label: 'Vergrößern' },
      { role: 'zoomOut', label: 'Verkleinern' },
      separator,
      { role: 'togglefullscreen', label: 'Vollbild' }
    ]
  }
  const diagnostics: MenuItemConstructorOptions = {
    label: 'Diagnose',
    submenu: [
      { id: 'diagnostics-start', label: 'Performance-Aufzeichnung starten', click: () => actions.startDiagnostics() },
      { id: 'diagnostics-stop', label: 'Aufzeichnung speichern', enabled: false, click: () => actions.stopDiagnostics() },
      separator,
      { label: 'Diagnoseordner öffnen', click: () => actions.openDiagnosticFolder() }
    ]
  }
  const window: MenuItemConstructorOptions = {
    role: 'windowMenu',
    label: 'Fenster',
    submenu: [
      { role: 'minimize', label: 'Minimieren' },
      ...(mac
        ? ([
            { role: 'zoom', label: 'Zoomen' },
            separator,
            { role: 'front', label: 'Alle nach vorn bringen' }
          ] satisfies MenuItemConstructorOptions[])
        : [])
    ]
  }
  return [...(mac ? [appMenu] : []), file, edit, view, diagnostics, window]
}
