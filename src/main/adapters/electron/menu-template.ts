/**
 * Das Menü der App, je Sprache und Plattform. Das App-Menü gibt es nur unter
 * macOS; unter Windows beendet „Datei → Beenden“ die App.
 *
 * Die Befehle kommen aus dem Register (`shared/commands.ts`, technik/140):
 * Kennung, Titel, Kürzel und ob sie wählbar sind. Die Standard-Einträge kommen
 * über ihre `role`, damit Kurzbefehle und Verhalten von Electron bleiben; nur
 * der Name kommt aus dem Katalog. Je Eintrag eine Aktion aus `MenuActions`
 * (Port `menu-host.ts`), bis Paket 3.1.
 */
import type { BaseWindow, MenuItemConstructorOptions } from 'electron'
import { LANGUAGES, languageNames } from '../../../shared/i18n'
import type { GoCommand } from '../../../shared/contract/go'
import { appMenuCommands, type AppMenuCommandId, type AppMenuState } from '../../../shared/app-menu-commands'
import type { Command } from '../../../shared/commands'
import type { MenuActions, MenuState } from '../../ports/menu-host'
import type { Page } from '../../ports/page'
import type { PlatformId } from '../../ports/host-platform'

const commandOf = (id: AppMenuCommandId): Command<AppMenuState> => appMenuCommands[id]
const enabledIn = (id: AppMenuCommandId, state: AppMenuState): boolean => commandOf(id).enabled?.(state) ?? true

/** Die Seite zum Fenster, das Electron beim Klick mitgibt; `null`: kein Fenster der App. */
type PageOf = (window: BaseWindow | undefined) => Page | null

const separator: MenuItemConstructorOptions = { type: 'separator' }

export function menuTemplate(
  host: PlatformId,
  actions: MenuActions,
  { messages, language, recording, inEnvironment, packaged, autoSave, sidebarCollapsed }: MenuState,
  pageOf: PageOf
): MenuItemConstructorOptions[] {
  const mac = host === 'darwin'
  const m = messages.menu
  // Claude Code schaltet `menu/menu.ts` nach (NEEDS_CLAUDE); das Menü entsteht wie bisher mit diesen Einträgen an.
  const state: AppMenuState = { host, inEnvironment, claudeReady: true, recording }
  const onPage =
    (run: (page: Page | null) => void): MenuItemConstructorOptions['click'] =>
    (_item, window) =>
      run(pageOf(window))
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
      // Das Kürzel erkennt das Fenster an der Lage der Taste (terminal/46); das Menü zeigt es nur.
      ...item('new-terminal', onPage(actions.newTerminal), { registerAccelerator: false }),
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
      // Das Fenster entscheidet und meldet den Stand zurück; das Häkchen folgt ihm (`menu/menu.ts`).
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
