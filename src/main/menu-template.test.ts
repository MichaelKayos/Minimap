import type { MenuItemConstructorOptions } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { messagesFor, type Language } from '../shared/i18n'
import { menuTemplate, type MenuActions, type MenuState } from './menu-template'

const actions: MenuActions = {
  newSession: vi.fn(),
  newSessionDialog: vi.fn(),
  fileSearch: vi.fn(),
  startPage: vi.fn(),
  startDiagnostics: vi.fn(),
  stopDiagnostics: vi.fn(),
  openDiagnosticFolder: vi.fn(),
  setLanguage: vi.fn()
}

const shortcut = (keys: string) => `CmdOrCtrl+${keys}`

const state = (language: Language, rest: Partial<MenuState> = {}): MenuState => ({
  messages: messagesFor(language),
  language,
  recording: false,
  ...rest
})

function items(template: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] {
  return template.flatMap((item) => [item, ...items(Array.isArray(item.submenu) ? item.submenu : [])])
}

describe.each(['darwin', 'win32'] as const)('menuTemplate (%s)', (host) => {
  const all = items(menuTemplate(host, shortcut, actions, state('de')))

  it('gibt jedem Eintrag einen deutschen Namen', () => {
    const unnamed = all.filter((item) => item.type !== 'separator' && !item.label)
    expect(unnamed).toEqual([])
    const english = /^(File|Edit|View|Window|Help|Undo|Redo|Cut|Copy|Paste|Select All|Close|Quit|Reload|Minimize|Zoom)$/
    expect(all.map((item) => item.label).filter((label) => label && english.test(label))).toEqual([])
  })

  it('gibt auf Englisch jedem Eintrag einen englischen Namen', () => {
    const english = items(menuTemplate(host, shortcut, actions, state('en')))
    const labels = english.map((item) => item.label).filter(Boolean)
    expect(labels).toContain('Edit')
    expect(labels).toContain('New Session')
    expect(labels.filter((label) => /[äöüß]|Datei|Bearbeiten|Fenster/.test(label!))).toEqual([])
  })

  it('führt die eigenen Befehle mit ihren Kurzbefehlen', () => {
    const own = all.filter((item) => item.click && item.type !== 'radio')
    expect(own.map((item) => [item.label, item.accelerator])).toEqual([
      ['Neue Session', 'CmdOrCtrl+N'],
      ['Neue Session mit Optionen …', 'CmdOrCtrl+Shift+N'],
      ['Datei suchen …', 'CmdOrCtrl+P'],
      ['Startseite', undefined],
      ['Performance-Aufzeichnung starten', undefined],
      ['Aufzeichnung speichern', undefined],
      ['Diagnoseordner öffnen', undefined]
    ])
  })

  it('kennt die Einträge für die Diagnose an ihrer ID', () => {
    expect(all.find((item) => item.id === 'diagnostics-start')?.enabled).not.toBe(false)
    expect(all.find((item) => item.id === 'diagnostics-stop')?.enabled).toBe(false)
  })

  it('zeigt eine laufende Aufzeichnung auch nach dem Neubau', () => {
    const recording = items(menuTemplate(host, shortcut, actions, state('en', { recording: true })))
    expect(recording.find((item) => item.id === 'diagnostics-start')?.enabled).toBe(false)
    expect(recording.find((item) => item.id === 'diagnostics-stop')?.enabled).toBe(true)
  })

  it('bietet die Sprachen an, die Wahl ist markiert', () => {
    const radios = items(menuTemplate(host, shortcut, actions, { ...state('de'), language: 'system' }))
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
    items(menuTemplate(host, shortcut, actions, state('de'))).map((item) => item.role)

  expect(roles('darwin')).toContain('appMenu')
  expect(roles('win32')).not.toContain('appMenu')
  // Unter Windows beendet „Datei → Beenden“ die App.
  expect(roles('win32')).toContain('quit')
})
