import type { MenuItemConstructorOptions } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { menuTemplate, type MenuActions } from './menu-template'

const actions: MenuActions = {
  newSession: vi.fn(),
  newSessionDialog: vi.fn(),
  fileSearch: vi.fn(),
  startPage: vi.fn(),
  startDiagnostics: vi.fn(),
  stopDiagnostics: vi.fn(),
  openDiagnosticFolder: vi.fn()
}

const shortcut = (keys: string) => `CmdOrCtrl+${keys}`

function items(template: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] {
  return template.flatMap((item) => [item, ...items(Array.isArray(item.submenu) ? item.submenu : [])])
}

describe.each(['darwin', 'win32'] as const)('menuTemplate (%s)', (host) => {
  const all = items(menuTemplate(host, shortcut, actions))

  it('gibt jedem Eintrag einen deutschen Namen', () => {
    const unnamed = all.filter((item) => item.type !== 'separator' && !item.label)
    expect(unnamed).toEqual([])
    const english = /^(File|Edit|View|Window|Help|Undo|Redo|Cut|Copy|Paste|Select All|Close|Quit|Reload|Minimize|Zoom)$/
    expect(all.map((item) => item.label).filter((label) => label && english.test(label))).toEqual([])
  })

  it('führt die eigenen Befehle mit ihren Kurzbefehlen', () => {
    const own = all.filter((item) => item.click)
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
})

it('hat das App-Menü nur unter macOS', () => {
  const roles = (host: 'darwin' | 'win32') => items(menuTemplate(host, shortcut, actions)).map((item) => item.role)

  expect(roles('darwin')).toContain('appMenu')
  expect(roles('win32')).not.toContain('appMenu')
  // Unter Windows beendet „Datei → Beenden“ die App.
  expect(roles('win32')).toContain('quit')
})
