import type { MenuItemConstructorOptions } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { messagesFor, type Language } from '../../../../src/shared/i18n'
import { appMenuCommands } from '../../../../src/shared/app-menu-commands'
import {
  ENVIRONMENT_ONLY,
  menuTemplate,
  NEEDS_CLAUDE,
  SIDEBAR_MENU_ID,
  syncSidebarItem,
  type MenuActions,
  type MenuState
} from '../../../../src/main/menu/menu-template'
import type { Page } from '../../../../src/main/ports/page'

/** Die Seite des Fensters, in dem geklickt wurde; ohne Fenster keine. */
const clickedPage = { id: 7 } as Page

const actions: MenuActions = {
  pageOf: (window) => (window ? clickedPage : null),
  newSession: vi.fn(),
  newSessionDialog: vi.fn(),
  fileSearch: vi.fn(),
  openFolder: vi.fn(),
  setup: vi.fn(),
  save: vi.fn(),
  toggleSidebar: vi.fn(),
  setAutoSave: vi.fn(),
  go: vi.fn(),
  startPage: vi.fn(),
  startDiagnostics: vi.fn(),
  stopDiagnostics: vi.fn(),
  openDiagnosticFolder: vi.fn(),
  about: vi.fn(),
  openLogFolder: vi.fn(),
  setLanguage: vi.fn(),
  zoom: vi.fn()
}

const state = (language: Language, rest: Partial<MenuState> = {}): MenuState => ({
  messages: messagesFor(language),
  language,
  recording: false,
  inEnvironment: true,
  packaged: false,
  autoSave: false,
  sidebarCollapsed: false,
  ...rest
})

function items(template: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] {
  return template.flatMap((item) => [item, ...items(Array.isArray(item.submenu) ? item.submenu : [])])
}

describe.each(['darwin', 'win32'] as const)('menuTemplate (%s)', (host) => {
  const all = items(menuTemplate(host, actions, state('de')))

  it('gibt jedem Eintrag einen deutschen Namen', () => {
    const unnamed = all.filter((item) => item.type !== 'separator' && !item.label)
    expect(unnamed).toEqual([])
    const english =
      /^(File|Edit|View|Window|Help|Undo|Redo|Cut|Copy|Paste|Select All|Close|Quit|Exit|Reload|Minimize|Zoom)$/
    expect(all.map((item) => item.label).filter((label) => label && english.test(label))).toEqual([])
  })

  it('gibt auf Englisch jedem Eintrag einen englischen Namen', () => {
    const english = items(menuTemplate(host, actions, state('en')))
    const labels = english.map((item) => item.label).filter(Boolean)
    expect(labels).toContain('Edit')
    expect(labels).toContain('New Session')
    expect(labels.filter((label) => /[äöüß]|Datei|Bearbeiten|Fenster/.test(label!))).toEqual([])
  })

  it('führt die eigenen Befehle mit ihren Kurzbefehlen', () => {
    const own = all.filter((item) => item.click && item.type !== 'radio' && item.type !== 'checkbox')
    // Unter Windows Strg+Umschalt, damit Strg+Buchstabe bei claude bleibt;
    // unter macOS Cmd wie bisher, „Ordner öffnen“ mit Cmd+O.
    const mod = host === 'darwin' ? 'Command' : 'Control'
    expect(own.map((item) => [item.label, item.accelerator])).toEqual([
      ['Neue Session', `${mod}+N`],
      ['Neue Session mit Optionen …', `${mod}+Shift+N`],
      ['Datei suchen …', `${mod}+P`],
      ['Ordner öffnen …', host === 'darwin' ? 'Command+O' : 'Control+Shift+O'],
      ['Projekt einrichten …', undefined],
      ['Speichern', `${mod}+S`],
      ['Startseite', undefined],
      ['Originalgröße', 'CommandOrControl+0'],
      ['Vergrößern', 'CommandOrControl+Plus'],
      ['Verkleinern', 'CommandOrControl+-'],
      ['Zurück zu den Sessions', `${mod}+Shift+G`],
      ['Feature Backlog', `${mod}+Shift+F`],
      ['Explorer', `${mod}+Shift+E`],
      ['Sessions', `${mod}+Shift+S`],
      ['Nächste Session, die dich braucht', `${mod}+Shift+A`],
      ['Rechts teilen', `${mod}+Shift+D`],
      ['Unten teilen', `${mod}+Shift+U`],
      ['Feld vergrößern oder wiederherstellen', `${mod}+Shift+M`],
      ['Feld schließen', `${mod}+Shift+W`],
      ['Feld links', `${mod}+Alt+Left`],
      ['Feld rechts', `${mod}+Alt+Right`],
      ['Feld darüber', `${mod}+Alt+Up`],
      ['Feld darunter', `${mod}+Alt+Down`],
      ...(host === 'darwin' ? [] : [['Über Minimap', undefined]]),
      ['Protokoll-Ordner öffnen', undefined],
      ['Performance-Aufzeichnung starten', undefined],
      ['Aufzeichnung speichern', undefined],
      ['Diagnoseordner öffnen', undefined]
    ])
  })

  it('schaltet im Fenster der Startseite ab, was nur in einer Umgebung geht (U14)', () => {
    const start = items(menuTemplate(host, actions, state('de', { inEnvironment: false })))
    const off = start.filter((item) => item.enabled === false).map((item) => item.label)
    expect(off).toEqual([
      'Neue Session',
      'Neue Session mit Optionen …',
      'Datei suchen …',
      'Projekt einrichten …',
      'Speichern',
      'Seitenleiste',
      'Zurück zu den Sessions',
      'Feature Backlog',
      'Explorer',
      'Sessions',
      'Nächste Session, die dich braucht',
      'Rechts teilen',
      'Unten teilen',
      'Feld vergrößern oder wiederherstellen',
      'Feld schließen',
      'Feld links',
      'Feld rechts',
      'Feld darüber',
      'Feld darunter',
      'Aufzeichnung speichern'
    ])
    expect(start.find((item) => item.label === 'Ordner öffnen …')?.enabled).not.toBe(false)
  })

  it('schickt „Gehe zu“ mit dem Befehl an das Fenster', () => {
    all.find((item) => item.label === 'Rechts teilen')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.go).toHaveBeenCalledWith(null, 'splitRight')
    all.find((item) => item.label === 'Unten teilen')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.go).toHaveBeenCalledWith(null, 'splitDown')
    all.find((item) => item.label === 'Feld rechts')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.go).toHaveBeenCalledWith(null, 'paneRight')
    all.find((item) => item.label === 'Feld schließen')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.go).toHaveBeenCalledWith(null, 'closePane')
    all.find((item) => item.label === 'Feature Backlog')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.go).toHaveBeenCalledWith(null, 'features')
  })

  it('schaltet „Automatisch speichern“ und zeigt den Stand', () => {
    const toggle = (on: boolean) =>
      items(menuTemplate(host, actions, state('de', { autoSave: on }))).find((item) => item.id === 'auto-save')!
    expect(toggle(false)).toMatchObject({ type: 'checkbox', checked: false, label: 'Automatisch speichern' })
    expect(toggle(true).checked).toBe(true)
    toggle(false).click!({ checked: true } as never, undefined, undefined as never)
    expect(actions.setAutoSave).toHaveBeenCalledWith(true)
    all.find((item) => item.id === 'save')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.save).toHaveBeenCalledWith(null)
  })

  it('zeigt „Ansicht → Seitenleiste“ mit Häkchen, solange sie zu sehen ist, und fragt das Fenster (app-rahmen/31)', () => {
    const item = (collapsed: boolean) =>
      items(menuTemplate(host, actions, state('de', { sidebarCollapsed: collapsed }))).find(
        (entry) => entry.id === 'sidebar-toggle'
      )!
    expect(item(false)).toMatchObject({ type: 'checkbox', checked: true, label: 'Seitenleiste', enabled: true })
    expect(item(true).checked).toBe(false)
    expect(items(menuTemplate(host, actions, state('en'))).find((entry) => entry.id === 'sidebar-toggle')?.label).toBe(
      'Sidebar'
    )
    const window = {} as never
    item(false).click!({ checked: false } as never, window, undefined as never)
    expect(actions.toggleSidebar).toHaveBeenCalledWith(clickedPage)
  })

  it('zoomt über eigene Einträge statt Rollen, damit die Fensterknöpfe mitgehen (app-rahmen/28)', () => {
    const zoom = all.filter((item) => item.id?.startsWith('zoom-'))
    expect(zoom.map((item) => item.role)).toEqual([undefined, undefined, undefined])
    for (const [id, step] of [
      ['zoom-in', 'in'],
      ['zoom-out', 'out'],
      ['zoom-reset', 'reset']
    ] as const) {
      all.find((item) => item.id === id)!.click!(undefined as never, undefined, undefined as never)
      expect(actions.zoom).toHaveBeenLastCalledWith(null, step)
    }
  })

  it('kennt die Einträge für die Diagnose an ihrer ID', () => {
    expect(all.find((item) => item.id === 'diagnostics-start')?.enabled).not.toBe(false)
    expect(all.find((item) => item.id === 'diagnostics-stop')?.enabled).toBe(false)
  })

  it('zeigt eine laufende Aufzeichnung auch nach dem Neubau', () => {
    const recording = items(menuTemplate(host, actions, state('en', { recording: true })))
    expect(recording.find((item) => item.id === 'diagnostics-start')?.enabled).toBe(false)
    expect(recording.find((item) => item.id === 'diagnostics-stop')?.enabled).toBe(true)
  })

  it('bietet die Sprachen an, die Wahl ist markiert', () => {
    const radios = items(menuTemplate(host, actions, { ...state('de'), language: 'system' })).filter(
      (item) => item.type === 'radio'
    )
    expect(radios.map((item) => [item.label, item.checked])).toEqual([
      ['Wie das System', true],
      ['Deutsch', false],
      ['English', false]
    ])
    radios[2]!.click!(undefined as never, undefined, undefined as never)
    expect(actions.setLanguage).toHaveBeenCalledWith('en')
  })
})

describe('Wörter, Entwickler-Einträge und Hilfe (Feinschliff 15)', () => {
  const labels = (host: 'darwin' | 'win32', rest: Partial<MenuState> = {}, language: Language = 'de') =>
    items(menuTemplate(host, actions, state(language, rest))).map((item) => item.label)

  it('spricht unter Windows die Sprache von Windows, unter macOS die von macOS (U14)', () => {
    expect(labels('win32')).toEqual(expect.arrayContaining(['Ansicht', 'Rückgängig', 'Einfügen']))
    expect(labels('win32')).not.toEqual(expect.arrayContaining(['Darstellung']))
    expect(labels('win32').filter((label) => label === 'Widerrufen' || label === 'Einsetzen')).toEqual([])
    expect(labels('darwin')).toEqual(expect.arrayContaining(['Darstellung', 'Widerrufen', 'Einsetzen']))
    expect(
      labels('darwin').filter((label) => label === 'Ansicht' || label === 'Rückgängig' || label === 'Einfügen')
    ).toEqual([])
  })

  it.each(['darwin', 'win32'] as const)('zeigt paketiert keine Entwickler-Einträge (%s, L9)', (host) => {
    const developer = ['Neu laden', 'Neu laden ohne Zwischenspeicher', 'Entwicklerwerkzeuge']
    expect(labels(host, { packaged: false })).toEqual(expect.arrayContaining(developer))
    expect(labels(host, { packaged: true }).filter((label) => developer.includes(label!))).toEqual([])
    const roles = items(menuTemplate(host, actions, state('de', { packaged: true }))).map((item) => item.role)
    expect(roles.filter((role) => role === 'reload' || role === 'forceReload' || role === 'toggleDevTools')).toEqual([])
  })

  it('hat unter Windows eine Hilfe mit „Über Minimap“, Protokoll und Diagnose', () => {
    const help = menuTemplate('win32', actions, state('de')).find((item) => item.role === 'help')!
    expect((help.submenu as MenuItemConstructorOptions[]).map((item) => item.label ?? '—')).toEqual([
      'Über Minimap',
      '—',
      'Protokoll-Ordner öffnen',
      '—',
      'Performance-Aufzeichnung starten',
      'Aufzeichnung speichern',
      'Diagnoseordner öffnen'
    ])
    ;(help.submenu as MenuItemConstructorOptions[])[0]!.click!(undefined as never, undefined, undefined as never)
    expect(actions.about).toHaveBeenCalled()
    // Unter macOS steht „Über Minimap“ im App-Menü, nicht doppelt.
    expect(labels('darwin').filter((label) => label === 'Über Minimap')).toHaveLength(1)
  })

  it('nennt „Beenden“ eindeutig', () => {
    expect(labels('win32')).toContain('Minimap beenden')
    expect(labels('win32', {}, 'en')).toContain('Exit Minimap')
    expect(labels('win32')).not.toContain('Beenden')
  })

  it('ordnet die Menüs gleich, macOS mit App-Menü vorn', () => {
    const top = (host: 'darwin' | 'win32') => menuTemplate(host, actions, state('de')).map((item) => item.label)
    expect(top('win32')).toEqual(['Datei', 'Bearbeiten', 'Ansicht', 'Gehe zu', 'Fenster', 'Hilfe'])
    expect(top('darwin')).toEqual(['Minimap', 'Datei', 'Bearbeiten', 'Darstellung', 'Gehe zu', 'Fenster', 'Hilfe'])
  })

  it('ordnet die Menüs auch auf Englisch gleich', () => {
    const top = (host: 'darwin' | 'win32') => menuTemplate(host, actions, state('en')).map((item) => item.label)
    expect(top('win32')).toEqual(['File', 'Edit', 'View', 'Go', 'Window', 'Help'])
    expect(top('darwin')).toEqual(['Minimap', 'File', 'Edit', 'View', 'Go', 'Window', 'Help'])
  })
})

it('hat das App-Menü nur unter macOS', () => {
  const roles = (host: 'darwin' | 'win32') => items(menuTemplate(host, actions, state('de'))).map((item) => item.role)

  expect(roles('darwin')).toContain('appMenu')
  expect(roles('win32')).not.toContain('appMenu')
  // Unter Windows beendet „Datei → Beenden“ die App.
  expect(roles('win32')).toContain('quit')
})

describe('Häkchen „Ansicht → Seitenleiste“ (app-rahmen/31)', () => {
  const menuWith = (item: { checked: boolean } | null) => ({
    getMenuItemById: vi.fn((id: string) => (id === SIDEBAR_MENU_ID ? item : null))
  })

  it('setzt das Häkchen, wenn die Seitenleiste zu sehen ist, und nimmt es weg, wenn sie eingeklappt ist', () => {
    const item = { checked: false }
    syncSidebarItem(menuWith(item), false)
    expect(item.checked).toBe(true)
    syncSidebarItem(menuWith(item), true)
    expect(item.checked).toBe(false)
  })

  it('holt ein Häkchen zurück, das Electron beim Klick schon umgelegt hat, obwohl sich der Stand nicht ändert', () => {
    const item = { checked: false }
    syncSidebarItem(menuWith(item), false)
    expect(item.checked).toBe(true)
  })

  it('tut nichts ohne Menü oder ohne den Eintrag', () => {
    expect(() => syncSidebarItem(null, true)).not.toThrow()
    expect(() => syncSidebarItem(menuWith(null), true)).not.toThrow()
  })
})

describe('Menü aus dem Befehls-Register (technik/140)', () => {
  /** Alle Einträge mit Untermenüs, ohne Striche. */
  const flat = (items: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] =>
    items
      .flatMap((item) => [item, ...(Array.isArray(item.submenu) ? flat(item.submenu) : [])])
      .filter(({ type }) => type !== 'separator')

  it('jeder Eintrag ohne Rolle von Electron hat eine Kennung im Register, auf jedem System', () => {
    for (const host of ['darwin', 'win32', 'linux'] as const) {
      const items = flat(menuTemplate(host, actions, state('de')))
      // Die Menüs oben (Datei, Gehe zu …) tragen nur einen Namen; die Sprachen sind Werte von `language`.
      const commands = items.filter(({ role, submenu, id }) => !role && !submenu && !id?.startsWith('language-'))
      expect(commands.length).toBeGreaterThan(20)
      for (const { id, label } of commands) expect(appMenuCommands, label).toHaveProperty([id!])
      expect(items.find(({ id }) => id === 'language')?.submenu).toHaveLength(3)
    }
  })

  it('nimmt Titel und Kürzel aus dem Register', () => {
    const items = flat(menuTemplate('win32', actions, state('en')))
    const goFeatures = items.find(({ id }) => id === 'go-features')!
    expect(goFeatures.label).toBe(messagesFor('en').menu.go.features)
    expect(goFeatures.accelerator).toBe('Control+Shift+F')
    expect(items.find(({ id }) => id === 'open-folder')?.accelerator).toBe('Control+Shift+O')
    expect(flat(menuTemplate('darwin', actions, state('de'))).find(({ id }) => id === 'open-folder')?.accelerator).toBe(
      'Command+O'
    )
  })

  it('„Über Minimap“ steht unter macOS nur als Rolle im App-Menü', () => {
    expect(flat(menuTemplate('darwin', actions, state('de'))).some(({ id }) => id === 'about')).toBe(false)
    expect(flat(menuTemplate('win32', actions, state('de'))).some(({ id }) => id === 'about')).toBe(true)
  })

  it('leitet die Einträge für Umgebung und Claude Code aus `enabled` im Register ab', () => {
    expect([...ENVIRONMENT_ONLY].sort()).toEqual([
      'file-search',
      'go-backToGrid',
      'go-closePane',
      'go-explorer',
      'go-features',
      'go-maximize',
      'go-nextNeedsYou',
      'go-paneDown',
      'go-paneLeft',
      'go-paneRight',
      'go-paneUp',
      'go-sessions',
      'go-splitDown',
      'go-splitRight',
      'new-session',
      'new-session-dialog',
      'project-setup',
      'save',
      'sidebar-toggle'
    ])
    expect([...NEEDS_CLAUDE].sort()).toEqual(['new-session', 'new-session-dialog'])
  })
})
