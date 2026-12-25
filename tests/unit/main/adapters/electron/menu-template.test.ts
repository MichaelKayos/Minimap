import type { MenuItemConstructorOptions } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { messagesFor, type Language } from '@src/shared/i18n'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { menuTemplate } from '@src/main/adapters/electron/menu-template'
import type { MenuActions, MenuState } from '@src/main/ports/menu-host'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'

/** Die Seite des Fensters, in dem geklickt wurde; ohne Fenster keine. */
const clickedPage = fakePage(7)

/** Die Seite zum Fenster des Klicks, wie `pageOfWindow` in `windows.ts`. */
const pageOf = (window: unknown): Page | null => (window ? clickedPage : null)

const actions = {
  toWindow: vi.fn(),
  run: vi.fn(),
  setLanguage: vi.fn()
} satisfies MenuActions

/** Ohne Fenster beim Klick: keine Seite, kein Häkchen. */
const noPage = { page: null, checked: false }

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
  const all = items(menuTemplate(host, actions, state('de'), pageOf))

  it('gibt jedem Eintrag einen deutschen Namen', () => {
    const unnamed = all.filter((item) => item.type !== 'separator' && !item.label)
    expect(unnamed).toEqual([])
    const english =
      /^(File|Edit|View|Window|Help|Undo|Redo|Cut|Copy|Paste|Select All|Close|Quit|Exit|Reload|Minimize|Zoom)$/
    expect(all.map((item) => item.label).filter((label) => label && english.test(label))).toEqual([])
  })

  it('gibt auf Englisch jedem Eintrag einen englischen Namen', () => {
    const english = items(menuTemplate(host, actions, state('en'), pageOf))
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
      ['Arbeitsstand mit PR anlegen', `${mod}+Alt+N`],
      ['Neues Terminal', 'Control+Shift+T'],
      ['Datei suchen …', `${mod}+P`],
      ['Ordner öffnen …', host === 'darwin' ? 'Command+O' : 'Control+Shift+O'],
      ['Projekt einrichten …', undefined],
      ['Speichern', `${mod}+S`],
      ['Startseite', undefined],
      ['Fenster schließen', undefined],
      ['Git-Leiste', `${mod}+Shift+G`],
      ['Originalgröße', `${mod}+0`],
      ['Vergrößern', `${mod}+Plus`],
      ['Verkleinern', `${mod}+-`],
      ['Zurück zu den Sessions', `${mod}+Shift+R`],
      ['Feature Backlog', `${mod}+Shift+F`],
      ['Explorer', `${mod}+Shift+E`],
      ['Sessions', `${mod}+Shift+S`],
      ['Nächste Session, die dich braucht', `${mod}+Shift+A`],
      ['Nächste Entscheidung', `${mod}+Shift+K`],
      // Die übrigen Ribbon-Bereiche ohne Kürzel (app-rahmen/64, Entscheidung 16).
      ['Workspace', undefined],
      ['Inbox', undefined],
      ['Workflows', undefined],
      ['Whiteboards', undefined],
      // Arbeitsstände (M15, 53); „Worktrees“ bleibt als früherer Weg zur Gruppe darunter (74).
      ['Arbeitsstände', undefined],
      ['Worktrees', undefined],
      ['Pull Requests', undefined],
      ['Azure DevOps', undefined],
      ['Studio', undefined],
      ['Projektkarte', undefined],
      ['Systemmonitor', undefined],
      // Strg+, bzw. Cmd+, öffnet die Einstellungen mit Fokus im Filter (app-rahmen/84).
      ['Einstellungen', `${mod}+,`],
      ['Rechts teilen', `${mod}+Shift+D`],
      ['Unten teilen', `${mod}+Shift+U`],
      ['Feld vergrößern oder wiederherstellen', `${mod}+Shift+M`],
      ['Feld schließen', `${mod}+Shift+W`],
      ['Feld links', `${mod}+Alt+Left`],
      ['Feld rechts', `${mod}+Alt+Right`],
      ['Feld darüber', `${mod}+Alt+Up`],
      ['Feld darunter', `${mod}+Alt+Down`],
      // Die Tabs (app-rahmen/98): Strg+Tab auch unter macOS mit Strg.
      ['Nächster Tab', 'Control+Tab'],
      ['Voriger Tab', 'Control+Shift+Tab'],
      ['Letzter Tab', `${mod}+9`],
      ['Neuer Workspace-Tab', `${mod}+T`],
      ['Tab schließen', `${mod}+W`],
      ['Tab nach links verschieben', `${mod}+Shift+PageUp`],
      ['Tab nach rechts verschieben', `${mod}+Shift+PageDown`],
      ['Systemmonitor', `${mod}+Shift+J`],
      ['Performance-Aufzeichnung starten', undefined],
      ['Aufzeichnung speichern', undefined],
      ['Diagnoseordner öffnen', undefined],
      ['Absturzberichte-Ordner öffnen', undefined],
      ['Entwicklerwerkzeuge öffnen', undefined],
      ['Tastenkürzel', host === 'darwin' ? 'Command+/' : 'F1'],
      ...(host === 'darwin' ? [] : [['Über Minimap', undefined]]),
      ['Protokoll-Ordner öffnen', undefined],
      // Abgesicherter Start (erweiterungen/12, Q23).
      ['Ohne Erweiterungen neu starten', undefined]
    ])
  })

  it('schaltet im Fenster der Startseite ab, was nur in einer Umgebung geht (U14)', () => {
    const start = items(menuTemplate(host, actions, state('de', { inEnvironment: false }), pageOf))
    const off = start.filter((item) => item.enabled === false).map((item) => item.label)
    expect(off).toEqual([
      'Neue Session',
      'Neue Session mit Optionen …',
      'Arbeitsstand mit PR anlegen',
      'Neues Terminal',
      'Datei suchen …',
      'Projekt einrichten …',
      'Speichern',
      'Seitenleiste',
      'Git-Leiste',
      'Zurück zu den Sessions',
      'Feature Backlog',
      'Explorer',
      'Sessions',
      'Nächste Session, die dich braucht',
      'Nächste Entscheidung',
      'Workspace',
      'Inbox',
      'Workflows',
      'Whiteboards',
      'Arbeitsstände',
      'Worktrees',
      'Pull Requests',
      'Azure DevOps',
      'Studio',
      'Projektkarte',
      'Systemmonitor',
      'Einstellungen',
      'Rechts teilen',
      'Unten teilen',
      'Feld vergrößern oder wiederherstellen',
      'Feld schließen',
      'Feld links',
      'Feld rechts',
      'Feld darüber',
      'Feld darunter',
      'Nächster Tab',
      'Voriger Tab',
      'Letzter Tab',
      'Neuer Workspace-Tab',
      'Tab nach links verschieben',
      'Tab nach rechts verschieben',
      'Systemmonitor',
      'Aufzeichnung speichern'
    ])
    expect(start.find((item) => item.label === 'Ordner öffnen …')?.enabled).not.toBe(false)
  })

  it('„Neues Terminal“ zeigt das Kürzel an und schickt den Menüklick ans Fenster', () => {
    const entry = all.find((item) => item.id === 'new-terminal')!
    expect(entry.registerAccelerator).toBe(false)
    entry.click!(undefined as never, {} as never, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith({ page: clickedPage, checked: false }, 'new-terminal')
  })

  it('die Tasten der Tabs fängt das Fenster vor dem Terminal ab; das Menü zeigt sie nur (app-rahmen/98)', () => {
    for (const id of ['go-nextTab', 'go-previousTab', 'go-lastTab', 'go-newTab', 'go-moveTabLeft', 'go-moveTabRight']) {
      expect(all.find((item) => item.id === id)?.registerAccelerator).toBe(false)
    }
  })

  it('Mod+W schließt den Tab: Das Menü nimmt die Taste und schickt sie ans Fenster, statt der Rolle `close` (ADR 0049)', () => {
    const entry = all.find((item) => item.id === 'go-closeTab')!
    expect(entry.accelerator).toBe(host === 'darwin' ? 'Command+W' : 'Control+W')
    expect(entry.registerAccelerator).toBeUndefined()
    expect(all.some((item) => item.role === 'close')).toBe(false)
    entry.click!(undefined as never, {} as never, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith({ page: clickedPage, checked: false }, 'go-closeTab')
  })

  it('„Fenster schließen“ führt der Hauptprozess aus, ohne Kürzel; Mod+W gilt auch auf der Startseite', () => {
    const entry = all.find((item) => item.id === 'window-close')!
    expect(entry.label).toBe('Fenster schließen')
    expect(entry.accelerator).toBeUndefined()
    entry.click!(undefined as never, {} as never, undefined as never)
    expect(actions.run).toHaveBeenCalledWith({ page: clickedPage, checked: false }, 'window-close')
    const start = items(menuTemplate(host, actions, state('de', { inEnvironment: false }), pageOf))
    expect(start.find((item) => item.id === 'go-closeTab')?.enabled).not.toBe(false)
  })

  it('schickt „Gehe zu“ mit dem Befehl an das Fenster', () => {
    all.find((item) => item.label === 'Rechts teilen')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith(noPage, 'go-splitRight')
    all.find((item) => item.label === 'Unten teilen')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith(noPage, 'go-splitDown')
    all.find((item) => item.label === 'Feld rechts')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith(noPage, 'go-paneRight')
    all.find((item) => item.label === 'Feld schließen')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith(noPage, 'go-closePane')
    all.find((item) => item.label === 'Feature Backlog')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith(noPage, 'go-features')
  })

  it('schickt jeden Befehl mit `window` im Register ans Fenster, die übrigen führt der Hauptprozess aus', () => {
    for (const item of all.filter(({ id }) => id && id in appMenuCommands && id !== 'language')) {
      actions.toWindow.mockClear()
      actions.run.mockClear()
      item.click!(undefined as never, undefined, undefined as never)
      const toWindow = (appMenuCommands as Record<string, { window?: true }>)[item.id!]!.window === true
      expect([item.id, actions.toWindow.mock.calls.length, actions.run.mock.calls.length]).toEqual([
        item.id,
        toWindow ? 1 : 0,
        toWindow ? 0 : 1
      ])
    }
  })

  it('schaltet „Automatisch speichern“ und zeigt den Stand', () => {
    const toggle = (on: boolean) =>
      items(menuTemplate(host, actions, state('de', { autoSave: on }), pageOf)).find((item) => item.id === 'auto-save')!
    expect(toggle(false)).toMatchObject({ type: 'checkbox', checked: false, label: 'Automatisch speichern' })
    expect(toggle(true).checked).toBe(true)
    toggle(false).click!({ checked: true } as never, undefined, undefined as never)
    expect(actions.run).toHaveBeenCalledWith({ page: null, checked: true }, 'auto-save')
    all.find((item) => item.id === 'save')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith(noPage, 'save')
  })

  it('zeigt „Ansicht → Seitenleiste“ mit Häkchen, solange sie zu sehen ist, und fragt das Fenster (app-rahmen/31)', () => {
    const item = (collapsed: boolean) =>
      items(menuTemplate(host, actions, state('de', { sidebarCollapsed: collapsed }), pageOf)).find(
        (entry) => entry.id === 'sidebar-toggle'
      )!
    expect(item(false)).toMatchObject({ type: 'checkbox', checked: true, label: 'Seitenleiste', enabled: true })
    expect(item(true).checked).toBe(false)
    expect(
      items(menuTemplate(host, actions, state('en'), pageOf)).find((entry) => entry.id === 'sidebar-toggle')?.label
    ).toBe('Sidebar')
    const window = {} as never
    item(false).click!({ checked: false } as never, window, undefined as never)
    expect(actions.toWindow).toHaveBeenCalledWith({ page: clickedPage, checked: false }, 'sidebar-toggle')
  })

  it('zoomt über eigene Einträge statt Rollen, damit die Fensterknöpfe mitgehen (app-rahmen/28)', () => {
    const zoom = all.filter((item) => item.id?.startsWith('zoom-'))
    expect(zoom.map((item) => item.role)).toEqual([undefined, undefined, undefined])
    for (const id of ['zoom-in', 'zoom-out', 'zoom-reset']) {
      all.find((item) => item.id === id)!.click!(undefined as never, undefined, undefined as never)
      expect(actions.run).toHaveBeenLastCalledWith(noPage, id)
    }
  })

  it('kennt die Einträge für die Diagnose an ihrer ID', () => {
    expect(all.find((item) => item.id === 'diagnostics-start')?.enabled).not.toBe(false)
    expect(all.find((item) => item.id === 'diagnostics-stop')?.enabled).toBe(false)
  })

  it('zeigt eine laufende Aufzeichnung auch nach dem Neubau', () => {
    const recording = items(menuTemplate(host, actions, state('en', { recording: true }), pageOf))
    expect(recording.find((item) => item.id === 'diagnostics-start')?.enabled).toBe(false)
    expect(recording.find((item) => item.id === 'diagnostics-stop')?.enabled).toBe(true)
  })

  it('bietet die Sprachen an, die Wahl ist markiert', () => {
    const radios = items(menuTemplate(host, actions, { ...state('de'), language: 'system' }, pageOf)).filter(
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
    items(menuTemplate(host, actions, state(language, rest), pageOf)).map((item) => item.label)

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
    const roles = items(menuTemplate(host, actions, state('de', { packaged: true }), pageOf)).map((item) => item.role)
    expect(roles.filter((role) => role === 'reload' || role === 'forceReload' || role === 'toggleDevTools')).toEqual([])
  })

  it('lässt Umschalt+Mod+R für „Zurück zum Raster“ frei, auch ohne Paket (git/06, G6)', () => {
    const all = items(menuTemplate('darwin', actions, state('de', { packaged: false }), pageOf))
    expect(all.find((item) => item.role === 'forceReload')?.accelerator).toBe('CmdOrCtrl+Alt+Shift+R')
  })

  it.each(['darwin', 'win32', 'linux'] as const)(
    'öffnet paketiert die Entwicklerwerkzeuge nur über „Diagnose“, ohne Kürzel (%s, security/07)',
    (host) => {
      const all = items(menuTemplate(host, actions, state('de', { packaged: true }), pageOf))
      const devTools = all.filter((item) => item.role === 'toggleDevTools' || item.id === 'diagnostics-devtools')
      expect(devTools).toEqual([
        expect.objectContaining({ id: 'diagnostics-devtools', label: 'Entwicklerwerkzeuge öffnen' })
      ])
      expect(devTools[0]!.accelerator).toBeUndefined()
      devTools[0]!.click!(undefined as never, undefined, undefined as never)
      expect(actions.run).toHaveBeenCalledWith(noPage, 'diagnostics-devtools')
    }
  )

  it('hat unter Windows eine Hilfe mit Tastenkürzeln, „Über Minimap“, Protokoll und Neustart ohne Erweiterungen, ohne Diagnose', () => {
    const help = menuTemplate('win32', actions, state('de'), pageOf).find((item) => item.role === 'help')!
    expect((help.submenu as MenuItemConstructorOptions[]).map((item) => item.label ?? '—')).toEqual([
      'Tastenkürzel',
      '—',
      'Über Minimap',
      '—',
      'Protokoll-Ordner öffnen',
      '—',
      'Ohne Erweiterungen neu starten'
    ])
    ;(help.submenu as MenuItemConstructorOptions[])[2]!.click!(undefined as never, undefined, undefined as never)
    expect(actions.run).toHaveBeenCalledWith(noPage, 'about')
    // Unter macOS steht „Über Minimap“ im App-Menü, nicht doppelt.
    expect(labels('darwin').filter((label) => label === 'Über Minimap')).toHaveLength(1)
  })

  it.each(['darwin', 'win32', 'linux'] as const)(
    '„Hilfe → Tastenkürzel“ steht oben, auch auf der Startseite, und geht ans Fenster (%s, hotkeys-anzeigen/04)',
    (host) => {
      for (const inEnvironment of [true, false]) {
        const menus = menuTemplate(host, actions, state('en', { inEnvironment }), pageOf)
        const help = menus.find((item) => item.role === 'help')!.submenu as MenuItemConstructorOptions[]
        expect(help[0]).toEqual(
          expect.objectContaining({
            id: 'key-overview',
            label: 'Keyboard shortcuts',
            accelerator: host === 'darwin' ? 'Command+/' : 'F1'
          })
        )
        expect(help[0]!.enabled).not.toBe(false)
        expect(help[0]!.registerAccelerator).not.toBe(false)
      }
      const entry = items(menuTemplate(host, actions, state('de'), pageOf)).find((item) => item.id === 'key-overview')!
      entry.click!(undefined as never, {} as never, undefined as never)
      expect(actions.toWindow).toHaveBeenCalledWith(expect.anything(), 'key-overview')
    }
  )

  it.each(['darwin', 'win32', 'linux'] as const)(
    'hat ein Menü „Diagnose“ mit dem Systemmonitor und fünf Einträgen, die in „Hilfe“ fehlen (%s)',
    (host) => {
      const menus = menuTemplate(host, actions, state('de'), pageOf)
      const submenu = (label: string) =>
        menus.find((item) => item.label === label)!.submenu as MenuItemConstructorOptions[]
      expect(submenu('Diagnose').map((item) => item.label ?? '—')).toEqual([
        'Systemmonitor',
        '—',
        'Performance-Aufzeichnung starten',
        'Aufzeichnung speichern',
        'Diagnoseordner öffnen',
        'Absturzberichte-Ordner öffnen',
        'Entwicklerwerkzeuge öffnen'
      ])
      expect(submenu('Hilfe').map((item) => item.label)).not.toContain('Entwicklerwerkzeuge öffnen')
      expect(submenu('Hilfe').filter((item) => String(item.id).startsWith('diagnostics-'))).toEqual([])
    }
  )

  it('nennt „Beenden“ eindeutig', () => {
    expect(labels('win32')).toContain('Minimap beenden')
    expect(labels('win32', {}, 'en')).toContain('Exit Minimap')
    expect(labels('win32')).not.toContain('Beenden')
  })

  it('ordnet die Menüs gleich, macOS mit App-Menü vorn', () => {
    const top = (host: 'darwin' | 'win32') => menuTemplate(host, actions, state('de'), pageOf).map((item) => item.label)
    expect(top('win32')).toEqual(['Datei', 'Bearbeiten', 'Ansicht', 'Gehe zu', 'Diagnose', 'Fenster', 'Hilfe'])
    expect(top('darwin')).toEqual([
      'Minimap',
      'Datei',
      'Bearbeiten',
      'Darstellung',
      'Gehe zu',
      'Diagnose',
      'Fenster',
      'Hilfe'
    ])
  })

  it('ordnet die Menüs auch auf Englisch gleich', () => {
    const top = (host: 'darwin' | 'win32') => menuTemplate(host, actions, state('en'), pageOf).map((item) => item.label)
    expect(top('win32')).toEqual(['File', 'Edit', 'View', 'Go', 'Diagnostics', 'Window', 'Help'])
    expect(top('darwin')).toEqual(['Minimap', 'File', 'Edit', 'View', 'Go', 'Diagnostics', 'Window', 'Help'])
  })
})

it('hat das App-Menü nur unter macOS', () => {
  const roles = (host: 'darwin' | 'win32') =>
    items(menuTemplate(host, actions, state('de'), pageOf)).map((item) => item.role)

  expect(roles('darwin')).toContain('appMenu')
  expect(roles('win32')).not.toContain('appMenu')
  // Unter Windows beendet „Datei → Beenden“ die App.
  expect(roles('win32')).toContain('quit')
})

describe('Menü aus dem Befehls-Register (user-interface/05)', () => {
  /** Alle Einträge mit Untermenüs, ohne Striche. */
  const flat = (items: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] =>
    items
      .flatMap((item) => [item, ...(Array.isArray(item.submenu) ? flat(item.submenu) : [])])
      .filter(({ type }) => type !== 'separator')

  it('jeder Eintrag ohne Rolle von Electron hat eine Kennung im Register, auf jedem System', () => {
    for (const host of ['darwin', 'win32', 'linux'] as const) {
      const items = flat(menuTemplate(host, actions, state('de'), pageOf))
      // Die Menüs oben (Datei, Gehe zu …) tragen nur einen Namen; die Sprachen sind Werte von `language`.
      const commands = items.filter(({ role, submenu, id }) => !role && !submenu && !id?.startsWith('language-'))
      expect(commands.length).toBeGreaterThan(20)
      for (const { id, label } of commands) expect(appMenuCommands, label).toHaveProperty([id!])
      expect(items.find(({ id }) => id === 'language')?.submenu).toHaveLength(3)
    }
  })

  it('nimmt Titel und Kürzel aus dem Register', () => {
    const items = flat(menuTemplate('win32', actions, state('en'), pageOf))
    const goFeatures = items.find(({ id }) => id === 'go-features')!
    expect(goFeatures.label).toBe(messagesFor('en').menu.go.features)
    expect(goFeatures.accelerator).toBe('Control+Shift+F')
    expect(items.find(({ id }) => id === 'open-folder')?.accelerator).toBe('Control+Shift+O')
    expect(
      flat(menuTemplate('darwin', actions, state('de'), pageOf)).find(({ id }) => id === 'open-folder')?.accelerator
    ).toBe('Command+O')
  })

  it('„Über Minimap“ steht unter macOS nur als Rolle im App-Menü', () => {
    expect(flat(menuTemplate('darwin', actions, state('de'), pageOf)).some(({ id }) => id === 'about')).toBe(false)
    expect(flat(menuTemplate('win32', actions, state('de'), pageOf)).some(({ id }) => id === 'about')).toBe(true)
  })
})
