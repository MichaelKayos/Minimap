/**
 * Das Menü der App, je Sprache und Plattform. Das App-Menü gibt es nur unter
 * macOS; unter Windows beendet „Datei → Beenden“ die App.
 *
 * Die Befehle kommen aus dem Register (`shared/commands.ts`, technik/140):
 * Kennung, Titel, Kürzel und ob sie wählbar sind. Die Standard-Einträge kommen
 * über ihre `role`, damit Kurzbefehle und Verhalten von Electron bleiben; nur
 * der Name kommt aus dem Katalog.
 */
import type { BaseWindow, MenuItemConstructorOptions } from 'electron'
import { LANGUAGES, languageNames, type LanguageSetting, type Messages } from '../../shared/i18n'
import type { GoCommand } from '../../shared/contract/go'
import { appMenuCommands, type AppMenuCommandId, type AppMenuState } from '../../shared/app-menu-commands'
import type { Command } from '../../shared/commands'
import type { Page } from '../ports/page'
import type { PlatformId } from '../ports/host-platform'
import type { ZoomStep } from '../windows/title-bar'

/**
 * Die Befehle bekommen die Seite des Fensters, in dem geklickt wurde, nicht das
 * Fenster (technik/118); `null`: kein Fenster der App.
 */
export interface MenuActions {
  /** Die Seite zum Fenster, das Electron beim Klick mitgibt. */
  pageOf(window: BaseWindow | undefined): Page | null
  newSession(page: Page | null): void
  newSessionDialog(page: Page | null): void
  fileSearch(page: Page | null): void
  openFolder(page: Page | null): void
  /** „Projekt einrichten …“ geht an das Fenster der Umgebung (setup-onboarding/01). */
  setup(page: Page | null): void
  /** „Speichern“ geht an die Vorschau des Fensters. */
  save(page: Page | null): void
  /** Der Schalter „Automatisch speichern“ gilt für die ganze App. */
  setAutoSave(on: boolean): void
  /** „Ansicht → Seitenleiste“: Das Fenster vorn klappt sie ein oder aus, im schmalen Fenster öffnet es die Schublade. */
  toggleSidebar(page: Page | null): void
  /** Die Befehle unter „Gehe zu“ gehen an das Fenster der Umgebung. */
  go(page: Page | null, command: GoCommand): void
  startPage(): void
  startDiagnostics(): void
  stopDiagnostics(): void
  openDiagnosticFolder(): void
  /** „Über Minimap“ unter Windows: die Versionen von Minimap, Electron und `claude`. */
  about(page: Page | null): void
  openLogFolder(): void
  setLanguage(setting: LanguageSetting): void
  /**
   * Vergrößern, Verkleinern, Originalgröße. Nicht über die Rollen von Electron:
   * Nach dem Zoomen müssen die Fensterknöpfe mitgehen (app-rahmen/28).
   */
  zoom(page: Page | null, step: ZoomStep): void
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

const ready: AppMenuState = { host: 'linux', inEnvironment: true, claudeReady: true, recording: false }
const commandOf = (id: AppMenuCommandId): Command<AppMenuState> => appMenuCommands[id]
const enabledIn = (id: AppMenuCommandId, state: AppMenuState): boolean => commandOf(id).enabled?.(state) ?? true
const appMenuIds = Object.keys(appMenuCommands) as AppMenuCommandId[]
/** Was nur geht, solange der Zustand `change` nicht gilt; aus dem Register abgeleitet. */
const offWhen = (change: Partial<AppMenuState>): readonly AppMenuCommandId[] =>
  appMenuIds.filter((id) => enabledIn(id, ready) && !enabledIn(id, { ...ready, ...change }))

/** Was eine neue Session startet: aus, bis Claude Code bereit ist (app-rahmen/32). */
export const NEEDS_CLAUDE: readonly string[] = offWhen({ claudeReady: false })

export const ENVIRONMENT_ONLY: readonly string[] = offWhen({ inEnvironment: false })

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
  const m = messages.menu
  // Claude Code schaltet `menu.ts` nach (NEEDS_CLAUDE); das Menü entsteht wie bisher mit diesen Einträgen an.
  const state: AppMenuState = { host, inEnvironment, claudeReady: true, recording }
  const onPage =
    (run: (page: Page | null) => void): MenuItemConstructorOptions['click'] =>
    (_item, window) =>
      run(actions.pageOf(window))
  /** Ein Eintrag aus dem Register; ausgeblendete fallen weg. */
  const item = (
    id: AppMenuCommandId,
    click: MenuItemConstructorOptions['click'] | undefined,
    extra: MenuItemConstructorOptions = {}
  ): MenuItemConstructorOptions[] => {
    const entry = commandOf(id)
    if (entry.visible && !entry.visible(state)) return []
    const accelerator = entry.keys?.(host)
    return [
      {
        id,
        label: entry.title(messages, state),
        ...(accelerator ? { accelerator } : {}),
        enabled: enabledIn(id, state),
        ...(click ? { click } : {}),
        ...extra
      }
    ]
  }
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
      ...item('new-session', onPage(actions.newSession)),
      ...item('new-session-dialog', onPage(actions.newSessionDialog)),
      ...item('file-search', onPage(actions.fileSearch)),
      ...item('open-folder', onPage(actions.openFolder)),
      ...item('project-setup', onPage(actions.setup)),
      ...item('save', onPage(actions.save)),
      ...item('auto-save', (item) => actions.setAutoSave(item.checked), { type: 'checkbox', checked: autoSave }),
      ...item('start-page', () => actions.startPage()),
      separator,
      { role: 'close', label: m.file.close },
      ...(mac ? [] : [{ role: 'quit', label: m.file.quit } satisfies MenuItemConstructorOptions])
    ]
  }
  const goItem = (command: GoCommand): MenuItemConstructorOptions[] =>
    item(
      `go-${command}`,
      onPage((page) => actions.go(page, command))
    )
  const go: MenuItemConstructorOptions = {
    label: m.go.label,
    submenu: [
      ...goItem('backToGrid'),
      ...goItem('features'),
      ...goItem('explorer'),
      ...goItem('sessions'),
      ...goItem('nextNeedsYou'),
      separator,
      ...goItem('splitRight'),
      ...goItem('splitDown'),
      ...goItem('maximize'),
      ...goItem('closePane'),
      separator,
      ...goItem('paneLeft'),
      ...goItem('paneRight'),
      ...goItem('paneUp'),
      ...goItem('paneDown')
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
      // Das Fenster entscheidet und meldet den Stand zurück; das Häkchen folgt ihm (`menu.ts`).
      ...item('sidebar-toggle', onPage(actions.toggleSidebar), { type: 'checkbox', checked: !sidebarCollapsed }),
      separator,
      // Nicht über die Rollen: Nach dem Zoomen müssen die Fensterknöpfe mitgehen (app-rahmen/28).
      ...item(
        'zoom-reset',
        onPage((page) => actions.zoom(page, 'reset'))
      ),
      ...item(
        'zoom-in',
        onPage((page) => actions.zoom(page, 'in'))
      ),
      ...item(
        'zoom-out',
        onPage((page) => actions.zoom(page, 'out'))
      ),
      separator,
      { role: 'togglefullscreen', label: m.view.fullScreen },
      separator,
      ...item('language', undefined, {
        submenu: (['system', ...LANGUAGES] as const).map((setting) => ({
          id: `language-${setting}`,
          type: 'radio',
          label: setting === 'system' ? messages.language.system : languageNames[setting],
          checked: setting === language,
          click: () => actions.setLanguage(setting)
        }))
      })
    ]
  }
  // Unter macOS steht „Über Minimap“ im App-Menü (`visible` im Register).
  const about = item('about', onPage(actions.about))
  const help: MenuItemConstructorOptions = {
    role: 'help',
    label: m.help.label,
    submenu: [
      ...about,
      ...(about.length ? [separator] : []),
      ...item('log-folder', () => actions.openLogFolder()),
      separator,
      ...item('diagnostics-start', () => actions.startDiagnostics()),
      ...item('diagnostics-stop', () => actions.stopDiagnostics()),
      ...item('diagnostics-folder', () => actions.openDiagnosticFolder())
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
