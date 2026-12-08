/**
 * Das Menü der App, je Sprache und Plattform. Das App-Menü gibt es nur unter
 * macOS; unter Windows beendet „Datei → Beenden“ die App.
 *
 * Die Standard-Einträge kommen über ihre `role`, damit Kurzbefehle und
 * Verhalten von Electron bleiben. Nur der Name kommt aus dem Katalog.
 */
import type { BaseWindow, MenuItemConstructorOptions } from 'electron'
import { LANGUAGES, languageNames, type LanguageSetting, type Messages } from '../shared/i18n'
import type { GoCommand } from '../shared/contract/go'
import { acceleratorOf, type MenuCommand } from '../shared/menu-keys'
import type { PlatformId } from './ports/host-platform'
import type { ZoomStep } from './title-bar'

export interface MenuActions {
  newSession(window: BaseWindow | undefined): void
  newSessionDialog(window: BaseWindow | undefined): void
  fileSearch(window: BaseWindow | undefined): void
  openFolder(window: BaseWindow | undefined): void
  /** „Projekt einrichten …“ geht an das Fenster der Umgebung (setup-onboarding/01). */
  setup(window: BaseWindow | undefined): void
  /** „Speichern“ geht an die Vorschau des Fensters. */
  save(window: BaseWindow | undefined): void
  /** Der Schalter „Automatisch speichern“ gilt für die ganze App. */
  setAutoSave(on: boolean): void
  /** „Ansicht → Seitenleiste“: Das Fenster vorn klappt sie ein oder aus, im schmalen Fenster öffnet es die Schublade. */
  toggleSidebar(window: BaseWindow | undefined): void
  /** Die Befehle unter „Gehe zu“ gehen an das Fenster der Umgebung. */
  go(window: BaseWindow | undefined, command: GoCommand): void
  startPage(): void
  startDiagnostics(): void
  stopDiagnostics(): void
  openDiagnosticFolder(): void
  /** „Über Minimap“ unter Windows: die Versionen von Minimap, Electron und `claude`. */
  about(window: BaseWindow | undefined): void
  openLogFolder(): void
  setLanguage(setting: LanguageSetting): void
  /**
   * Vergrößern, Verkleinern, Originalgröße. Nicht über die Rollen von Electron:
   * Nach dem Zoomen müssen die Fensterknöpfe mitgehen (app-rahmen/28).
   */
  zoom(window: BaseWindow | undefined, step: ZoomStep): void
}

/**
 * Die Einträge, die nur im Fenster einer Umgebung etwas tun können. Im Fenster
 * der Startseite sind sie aus (U14).
 */
export const SIDEBAR_MENU_ID = 'sidebar-toggle'

/** Was `syncSidebarItem` vom Menü braucht; Electrons `Menu` erfüllt es. */
interface SidebarItemLookup {
  getMenuItemById(id: string): { checked: boolean } | null
}

/**
 * Hakt „Ansicht → Seitenleiste“ passend zum Stand an: Häkchen heißt „Seitenleiste
 * ist zu sehen“ (app-rahmen/31). Ohne Menü oder Eintrag geschieht nichts.
 */
export function syncSidebarItem(menu: SidebarItemLookup | null, collapsed: boolean): void {
  const item = menu?.getMenuItemById(SIDEBAR_MENU_ID)
  if (item) item.checked = !collapsed
}

/** Was eine neue Session startet: aus, bis Claude Code bereit ist (app-rahmen/32). */
export const NEEDS_CLAUDE: readonly string[] = ['new-session', 'new-session-dialog']

export const ENVIRONMENT_ONLY = [SIDEBAR_MENU_ID, 'new-session', 'new-session-dialog', 'file-search', 'project-setup', 'save', 'go-backToGrid',
  'go-features', 'go-explorer', 'go-sessions', 'go-nextNeedsYou', 'go-openBeside'] as const

/** Was das Menü außer den Befehlen braucht. */
export interface MenuState {
  messages: Messages
  language: LanguageSetting
  /** Eine Aufzeichnung läuft: „Aufzeichnung speichern“ ist an, „starten“ aus. */
  recording: boolean
  /** Das Fenster vorn zeigt eine Umgebung; sonst sind ihre Einträge aus. */
  inEnvironment: boolean
  /** Paketiert gibt es kein „Neu laden“ und keine Entwicklerwerkzeuge (L9). */
  packaged: boolean
  /** „Automatisch speichern“ ist an. */
  autoSave: boolean
  /** Die Seitenleiste ist eingeklappt: „Seitenleiste“ unter „Ansicht“ ist ohne Häkchen. */
  sidebarCollapsed: boolean
}

const separator: MenuItemConstructorOptions = { type: 'separator' }

export function menuTemplate(
  host: PlatformId,
  actions: MenuActions,
  { messages, language, recording, inEnvironment, packaged, autoSave, sidebarCollapsed }: MenuState
): MenuItemConstructorOptions[] {
  const mac = host === 'darwin'
  const key = (command: MenuCommand): string => acceleratorOf(host, command)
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
        id: 'new-session',
        label: m.file.newSession,
        accelerator: key('newSession'),
        enabled: inEnvironment,
        click: (_item, window) => actions.newSession(window)
      },
      {
        id: 'new-session-dialog',
        label: m.file.newSessionDialog,
        accelerator: key('newSessionDialog'),
        enabled: inEnvironment,
        click: (_item, window) => actions.newSessionDialog(window)
      },
      {
        id: 'file-search',
        label: m.file.fileSearch,
        accelerator: key('fileSearch'),
        enabled: inEnvironment,
        click: (_item, window) => actions.fileSearch(window)
      },
      {
        label: m.file.openFolder,
        accelerator: key('openFolder'),
        click: (_item, window) => actions.openFolder(window)
      },
      {
        id: 'project-setup',
        label: m.file.setup,
        enabled: inEnvironment,
        click: (_item, window) => actions.setup(window)
      },
      {
        id: 'save',
        label: m.file.save,
        accelerator: key('save'),
        enabled: inEnvironment,
        click: (_item, window) => actions.save(window)
      },
      {
        id: 'auto-save',
        label: m.file.autoSave,
        type: 'checkbox',
        checked: autoSave,
        click: (item) => actions.setAutoSave(item.checked)
      },
      { label: m.file.startPage, click: () => actions.startPage() },
      separator,
      { role: 'close', label: m.file.close },
      ...(mac ? [] : [{ role: 'quit', label: m.file.quit } satisfies MenuItemConstructorOptions])
    ]
  }
  const goItem = (command: GoCommand): MenuItemConstructorOptions => ({
    id: `go-${command}`,
    label: m.go[command],
    accelerator: key(command),
    enabled: inEnvironment,
    click: (_item, window) => actions.go(window, command)
  })
  const go: MenuItemConstructorOptions = {
    label: m.go.label,
    submenu: [
      goItem('backToGrid'),
      goItem('features'),
      goItem('explorer'),
      goItem('sessions'),
      goItem('nextNeedsYou'),
      separator,
      goItem('openBeside')
    ]
  }
  const edit: MenuItemConstructorOptions = {
    label: m.edit.label,
    submenu: [
      { role: 'undo', label: m.edit.undo[host] },
      { role: 'redo', label: m.edit.redo },
      separator,
      { role: 'cut', label: m.edit.cut },
      { role: 'copy', label: m.edit.copy },
      { role: 'paste', label: m.edit.paste[host] },
      { role: 'selectAll', label: m.edit.selectAll }
    ]
  }
  const developer: MenuItemConstructorOptions[] = packaged
    ? []
    : [
        { role: 'reload', label: m.view.reload },
        { role: 'forceReload', label: m.view.forceReload },
        { role: 'toggleDevTools', label: m.view.devTools },
        separator
      ]
  const view: MenuItemConstructorOptions = {
    label: m.view.label[host],
    submenu: [
      ...developer,
      {
        id: SIDEBAR_MENU_ID,
        label: m.view.sidebar,
        type: 'checkbox',
        checked: !sidebarCollapsed,
        enabled: inEnvironment,
        // Das Fenster entscheidet und meldet den Stand zurück; das Häkchen folgt ihm (`menu.ts`).
        click: (_item, window) => actions.toggleSidebar(window)
      },
      separator,
      // Dieselben Kürzel wie die Rollen `resetZoom`, `zoomIn` und `zoomOut`.
      { id: 'zoom-reset', label: m.view.resetZoom, accelerator: 'CommandOrControl+0', click: (_item, window) => actions.zoom(window, 'reset') },
      { id: 'zoom-in', label: m.view.zoomIn, accelerator: 'CommandOrControl+Plus', click: (_item, window) => actions.zoom(window, 'in') },
      { id: 'zoom-out', label: m.view.zoomOut, accelerator: 'CommandOrControl+-', click: (_item, window) => actions.zoom(window, 'out') },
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
  // Unter macOS steht „Über Minimap“ im App-Menü.
  const about: MenuItemConstructorOptions[] = mac
    ? []
    : [{ label: m.help.about, click: (_item, window) => actions.about(window) }, separator]
  const help: MenuItemConstructorOptions = {
    role: 'help',
    label: m.help.label,
    submenu: [
      ...about,
      { label: m.help.logFolder, click: () => actions.openLogFolder() },
      separator,
      { id: 'diagnostics-start', label: m.diagnostics.start, enabled: !recording, click: () => actions.startDiagnostics() },
      { id: 'diagnostics-stop', label: m.diagnostics.stop, enabled: recording, click: () => actions.stopDiagnostics() },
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
  return [...(mac ? [appMenu] : []), file, edit, view, go, window, help]
}
