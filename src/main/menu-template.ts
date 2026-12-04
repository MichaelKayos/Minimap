/**
 * Das Menü der App, je Sprache und Plattform. Das App-Menü gibt es nur unter
 * macOS; unter Windows beendet „Datei → Beenden“ die App.
 *
 * Die Standard-Einträge kommen über ihre `role`, damit Kurzbefehle und
 * Verhalten von Electron bleiben. Nur der Name kommt aus dem Katalog.
 */
import type { BaseWindow, MenuItemConstructorOptions } from 'electron'
import { LANGUAGES, languageNames, type LanguageSetting, type Messages } from '../shared/i18n'

export interface MenuActions {
  newSession(window: BaseWindow | undefined): void
  newSessionDialog(window: BaseWindow | undefined): void
  fileSearch(window: BaseWindow | undefined): void
  startPage(): void
  startDiagnostics(): void
  stopDiagnostics(): void
  openDiagnosticFolder(): void
  setLanguage(setting: LanguageSetting): void
}

/** Was das Menü außer den Befehlen braucht. */
export interface MenuState {
  messages: Messages
  language: LanguageSetting
  /** Eine Aufzeichnung läuft: „Aufzeichnung speichern“ ist an, „starten“ aus. */
  recording: boolean
}

const separator: MenuItemConstructorOptions = { type: 'separator' }

export function menuTemplate(
  host: 'darwin' | 'win32',
  shortcut: (keys: string) => string,
  actions: MenuActions,
  { messages, language, recording }: MenuState
): MenuItemConstructorOptions[] {
  const mac = host === 'darwin'
  const m = messages.menu
  const appMenu: MenuItemConstructorOptions = {
    role: 'appMenu',
    label: 'Minimap',
    submenu: [
      { role: 'about', label: m.app.about },
      separator,
      { role: 'services', label: m.app.services },
      separator,
      { role: 'hide', label: m.app.hide },
      { role: 'hideOthers', label: m.app.hideOthers },
      { role: 'unhide', label: m.app.unhide },
      separator,
      { role: 'quit', label: m.app.quit }
    ]
  }
  // Die Startseite schließt sich, sobald eine Umgebung offen ist. Ohne den
  // Eintrag „Startseite“ käme man dann nicht zu ihr zurück.
  const file: MenuItemConstructorOptions = {
    label: m.file.label,
    submenu: [
      {
        label: m.file.newSession,
        accelerator: shortcut('N'),
        click: (_item, window) => actions.newSession(window)
      },
      {
        label: m.file.newSessionDialog,
        accelerator: shortcut('Shift+N'),
        click: (_item, window) => actions.newSessionDialog(window)
      },
      {
        label: m.file.fileSearch,
        accelerator: shortcut('P'),
        click: (_item, window) => actions.fileSearch(window)
      },
      { label: m.file.startPage, click: () => actions.startPage() },
      separator,
      { role: 'close', label: m.file.close },
      ...(mac ? [] : [{ role: 'quit', label: m.file.quit } satisfies MenuItemConstructorOptions])
    ]
  }
  const edit: MenuItemConstructorOptions = {
    label: m.edit.label,
    submenu: [
      { role: 'undo', label: m.edit.undo },
      { role: 'redo', label: m.edit.redo },
      separator,
      { role: 'cut', label: m.edit.cut },
      { role: 'copy', label: m.edit.copy },
      { role: 'paste', label: m.edit.paste },
      { role: 'selectAll', label: m.edit.selectAll }
    ]
  }
  const view: MenuItemConstructorOptions = {
    label: m.view.label,
    submenu: [
      { role: 'reload', label: m.view.reload },
      { role: 'forceReload', label: m.view.forceReload },
      { role: 'toggleDevTools', label: m.view.devTools },
      separator,
      { role: 'resetZoom', label: m.view.resetZoom },
      { role: 'zoomIn', label: m.view.zoomIn },
      { role: 'zoomOut', label: m.view.zoomOut },
      separator,
      { role: 'togglefullscreen', label: m.view.fullScreen },
      separator,
      {
        label: messages.language.menu,
        submenu: (['system', ...LANGUAGES] as const).map((setting) => ({
          type: 'radio',
          label: setting === 'system' ? messages.language.system : languageNames[setting],
          checked: setting === language,
          click: () => actions.setLanguage(setting)
        }))
      }
    ]
  }
  const diagnostics: MenuItemConstructorOptions = {
    label: m.diagnostics.label,
    submenu: [
      { id: 'diagnostics-start', label: m.diagnostics.start, enabled: !recording, click: () => actions.startDiagnostics() },
      { id: 'diagnostics-stop', label: m.diagnostics.stop, enabled: recording, click: () => actions.stopDiagnostics() },
      separator,
      { label: m.diagnostics.openFolder, click: () => actions.openDiagnosticFolder() }
    ]
  }
  const window: MenuItemConstructorOptions = {
    role: 'windowMenu',
    label: m.window.label,
    submenu: [
      { role: 'minimize', label: m.window.minimize },
      ...(mac
        ? ([
            { role: 'zoom', label: m.window.zoom },
            separator,
            { role: 'front', label: m.window.front }
          ] satisfies MenuItemConstructorOptions[])
        : [])
    ]
  }
  return [...(mac ? [appMenu] : []), file, edit, view, diagnostics, window]
}
