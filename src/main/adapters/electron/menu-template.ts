/**
 * Das Menü der App, je Sprache und Plattform. Das App-Menü gibt es nur unter
 * macOS; unter Windows beendet „Datei → Beenden“ die App.
 *
 * Die Befehle kommen aus dem Register (`shared/app-menu-commands.ts`, user-interface/05,
 * app-rahmen/49): Kennung, Titel, Kürzel, Untermenü, Abschnitt, ob sie wählbar
 * sind und ob sie ans Fenster gehen. Ein neuer Befehl erscheint von selbst in
 * seinem Untermenü. Die Standard-Einträge kommen über ihre `role`, damit
 * Kurzbefehle und Verhalten von Electron bleiben; nur der Name kommt aus dem Katalog.
 */
import type { BaseWindow, MenuItemConstructorOptions } from 'electron'
import { LANGUAGES, languageNames } from '../../../shared/i18n'
import {
  appMenuCommands,
  menuOrder,
  type AppMenuCommand,
  type AppMenuCommandId,
  type AppMenuState,
  type AppSubmenu,
  type MainCommandId,
  type WindowCommandId
} from '../../../shared/app-menu-commands'
import { acceleratorOf } from '../../../shared/command-keys'
import type { MenuActions, MenuState, UserMenuEntry } from '../../ports/menu-host'
import type { WindowConnection } from '../../ports/connection'
import type { PlatformId } from '../../ports/host-platform'

const commandOf = (id: AppMenuCommandId): AppMenuCommand => appMenuCommands[id]
const appMenuIds = Object.keys(appMenuCommands) as AppMenuCommandId[]

/** Die Seite zum Fenster, das Electron beim Klick mitgibt; `null`: kein Fenster der App. */
type PageOf = (window: BaseWindow | undefined) => WindowConnection | null

const separator: MenuItemConstructorOptions = { type: 'separator' }

/** Die Befehle der Tabs, deren Taste das Fenster abfängt; das Menü zeigt sie nur. */
const TAB_KEY_COMMANDS = [
  'go-nextTab',
  'go-previousTab',
  'go-lastTab',
  'go-newTab',
  'go-moveTabLeft',
  'go-moveTabRight'
] as const satisfies readonly AppMenuCommandId[]

/** Ein Abschnitt eines Untermenüs, nach seinem Namen im Register. */
interface Section {
  name: string
  items: MenuItemConstructorOptions[]
}

/** Abschnitte mit einem Strich dazwischen. */
const joined = (sections: readonly Section[]): MenuItemConstructorOptions[] =>
  sections.flatMap(({ items }, index) => (index ? [separator, ...items] : items))

export function menuTemplate(
  host: PlatformId,
  actions: MenuActions,
  { messages, language, recording, inEnvironment, packaged, autoSave, sidebarCollapsed, user = [] }: MenuState,
  pageOf: PageOf
): MenuItemConstructorOptions[] {
  const mac = host === 'darwin'
  const m = messages.menu
  // Claude Code schaltet `menu/menu.ts` nach (NEEDS_CLAUDE); das Menü entsteht wie bisher mit diesen Einträgen an.
  const state: AppMenuState = { host, inEnvironment, claudeReady: true, recording }
  /** Was nicht nur Titel und Klick ist: Häkchen und die Sprachen. */
  const extras: Partial<Record<AppMenuCommandId, MenuItemConstructorOptions>> = {
    // Das Fenster fängt das Kürzel vor dem Terminal ab; das Menü zeigt es an.
    'new-terminal': { registerAccelerator: false },
    // Die Tasten der Tabs ebenso, auch vor dem Terminal (app-rahmen/98, `frame/tab-keys.ts`).
    ...Object.fromEntries(TAB_KEY_COMMANDS.map((id) => [id, { registerAccelerator: false }])),
    'auto-save': { type: 'checkbox', checked: autoSave },
    // Das Fenster entscheidet und meldet den Stand zurück; das Häkchen folgt ihm (`menu/menu.ts`).
    'sidebar-toggle': { type: 'checkbox', checked: !sidebarCollapsed },
    language: {
      submenu: (['system', ...LANGUAGES] as const).map((setting) => ({
        id: `language-${setting}`,
        type: 'radio',
        label: setting === 'system' ? messages.language.system : languageNames[setting],
        checked: setting === language,
        click: () => actions.setLanguage(setting)
      }))
    }
  }
  const clickOf = (id: AppMenuCommandId): MenuItemConstructorOptions['click'] | undefined => {
    if (id === 'language') return undefined
    return (item, window) => {
      const context = { page: pageOf(window), checked: !!item?.checked }
      if (commandOf(id).window) actions.toWindow(context, id as WindowCommandId)
      else actions.run(context, id as MainCommandId)
    }
  }
  /** Ein Eintrag aus dem Register. */
  const item = (id: AppMenuCommandId): MenuItemConstructorOptions => {
    const entry = commandOf(id)
    const click = clickOf(id)
    return {
      id,
      label: entry.title(messages, state),
      ...(entry.keys ? { accelerator: acceleratorOf(entry.keys, host) } : {}),
      enabled: entry.enabled?.(state) ?? true,
      ...(click ? { click } : {}),
      ...extras[id]
    }
  }
  /**
   * Ein Befehl einer Nutzer-Erweiterung (erweiterungen/28): Das Fenster fängt seine Taste ab, das Menü zeigt sie nur
   * (`registerAccelerator: false`, wie `new-terminal`); auf der Startseite aus.
   */
  const userItem = (entry: UserMenuEntry): MenuItemConstructorOptions => ({
    id: entry.id,
    label: entry.label,
    ...(entry.accelerator !== undefined && { accelerator: entry.accelerator, registerAccelerator: false }),
    enabled: inEnvironment,
    click: (_item, window) => actions.toUser?.({ page: pageOf(window), checked: false }, entry.id)
  })
  /** Ein Eintrag des Untermenüs mit seinem Abschnitt: aus dem Register oder von einer Nutzer-Erweiterung. */
  const placed = (one: AppMenuCommandId | UserMenuEntry) =>
    typeof one === 'string'
      ? { section: commandOf(one).section, item: item(one) }
      : { section: one.section, item: userItem(one) }
  /** Die Abschnitte eines Untermenüs aus dem Register und von Nutzern; ausgeblendete Einträge fallen weg. */
  const sectionsOf = (menu: AppSubmenu): Section[] => {
    const shown = appMenuIds.filter((id) => {
      const entry = commandOf(id)
      return entry.menu === menu && (!entry.visible || entry.visible(state))
    })
    const sections: Section[] = []
    for (const one of menuOrder(
      shown,
      user.filter((entry) => entry.menu === menu)
    )) {
      const { section, item: made } = placed(one as AppMenuCommandId | UserMenuEntry)
      const last = sections.at(-1)
      if (last?.name === section) last.items.push(made)
      else sections.push({ name: section, items: [made] })
    }
    return sections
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
  // „Fenster schließen“ (`window-close`) und unter Windows und Linux „Beenden“ in einem Abschnitt.
  const fileSections = sectionsOf('file')
  const windowSection = fileSections.find(({ name }) => name === 'window')
  if (!mac) windowSection?.items.push({ role: 'quit', label: m.file.quit })
  const file: MenuItemConstructorOptions = { label: m.file.label, submenu: joined(fileSections) }
  const go: MenuItemConstructorOptions = { label: m.go.label, submenu: joined(sectionsOf('go')) }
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
        // Nicht Umschalt+Mod+R wie in Electron: Das ist „Zurück zum Raster“ (git/06, G6).
        { role: 'forceReload', label: m.view.forceReload, accelerator: 'CmdOrCtrl+Alt+Shift+R' },
        { role: 'toggleDevTools', label: m.view.devTools },
        separator
      ]
  // Vollbild ist eine Rolle: ein eigener Abschnitt vor der Sprache.
  const viewSections = sectionsOf('view')
  const languageAt = viewSections.findIndex(({ name }) => name === 'language')
  viewSections.splice(languageAt < 0 ? viewSections.length : languageAt, 0, {
    name: 'fullscreen',
    items: [{ role: 'togglefullscreen', label: m.view.fullScreen }]
  })
  const view: MenuItemConstructorOptions = {
    label: m.view.label[host],
    submenu: [...developer, ...joined(viewSections)]
  }
  // Unter macOS steht „Über Minimap“ im App-Menü (`visible` im Register).
  const help: MenuItemConstructorOptions = { role: 'help', label: m.help.label, submenu: joined(sectionsOf('help')) }
  // Vor „Fenster“ und „Hilfe“: unter macOS bleiben diese beiden am Ende der Leiste, auf den anderen Systemen gleich.
  const diagnostics: MenuItemConstructorOptions = {
    label: m.diagnostics.label,
    submenu: joined(sectionsOf('diagnostics'))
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
  return [...(mac ? [appMenu] : []), file, edit, view, go, diagnostics, window, help]
}
