import type { MenuItemConstructorOptions } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { messagesFor, type Language } from '../shared/i18n'
import { menuTemplate, type MenuActions, type MenuState } from './menu-template'

const actions: MenuActions = {
  newSession: vi.fn(),
  newSessionDialog: vi.fn(),
  fileSearch: vi.fn(),
  openFolder: vi.fn(),
  go: vi.fn(),
  startPage: vi.fn(),
  startDiagnostics: vi.fn(),
  stopDiagnostics: vi.fn(),
  openDiagnosticFolder: vi.fn(),
  setLanguage: vi.fn()
}

const state = (language: Language, rest: Partial<MenuState> = {}): MenuState => ({
  messages: messagesFor(language),
  language,
  recording: false,
  inEnvironment: true,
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
    const english = /^(File|Edit|View|Window|Help|Undo|Redo|Cut|Copy|Paste|Select All|Close|Quit|Reload|Minimize|Zoom)$/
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
    const own = all.filter((item) => item.click && item.type !== 'radio')
    // Unter Windows Strg+Umschalt, damit Strg+Buchstabe bei claude bleibt;
    // unter macOS Cmd wie bisher, „Ordner öffnen“ mit Cmd+O.
    const mod = host === 'darwin' ? 'Command' : 'Control'
    expect(own.map((item) => [item.label, item.accelerator])).toEqual([
      ['Neue Session', `${mod}+N`],
      ['Neue Session mit Optionen …', `${mod}+Shift+N`],
      ['Datei suchen …', `${mod}+P`],
      ['Ordner öffnen …', host === 'darwin' ? 'Command+O' : 'Control+Shift+O'],
      ['Startseite', undefined],
      ['Zurück zum Raster', `${mod}+Shift+G`],
      ['Session wechseln …', `${mod}+Shift+S`],
      ['Nächste Session, die dich braucht', `${mod}+Shift+A`],
      ['Daneben öffnen …', `${mod}+Shift+D`],
      ['Performance-Aufzeichnung starten', undefined],
      ['Aufzeichnung speichern', undefined],
      ['Diagnoseordner öffnen', undefined]
    ])
  })

  it('schaltet im Fenster der Startseite ab, was nur in einer Umgebung geht (U14)', () => {
    const start = items(menuTemplate(host, actions, state('de', { inEnvironment: false })))
    const off = start.filter((item) => item.enabled === false).map((item) => item.label)
    expect(off).toEqual(['Neue Session', 'Neue Session mit Optionen …', 'Datei suchen …', 'Zurück zum Raster',
      'Session wechseln …', 'Nächste Session, die dich braucht', 'Daneben öffnen …', 'Aufzeichnung speichern'])
    expect(start.find((item) => item.label === 'Ordner öffnen …')?.enabled).not.toBe(false)
  })

  it('schickt „Gehe zu“ mit dem Befehl an das Fenster', () => {
    all.find((item) => item.label === 'Daneben öffnen …')!.click!(undefined as never, undefined, undefined as never)
    expect(actions.go).toHaveBeenCalledWith(undefined, 'openBeside')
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
    const radios = items(menuTemplate(host, actions, { ...state('de'), language: 'system' }))
      .filter((item) => item.type === 'radio')
    expect(radios.map((item) => [item.label, item.checked])).toEqual([
      ['Wie das System', true],
      ['Deutsch', false],
      ['English', false]
    ])
    radios[2]!.click!(undefined as never, undefined, undefined as never)
    expect(actions.setLanguage).toHaveBeenCalledWith('en')
  })
})

it('hat das App-Menü nur unter macOS', () => {
  const roles = (host: 'darwin' | 'win32') =>
    items(menuTemplate(host, actions, state('de'))).map((item) => item.role)

  expect(roles('darwin')).toContain('appMenu')
  expect(roles('win32')).not.toContain('appMenu')
  // Unter Windows beendet „Datei → Beenden“ die App.
  expect(roles('win32')).toContain('quit')
})
