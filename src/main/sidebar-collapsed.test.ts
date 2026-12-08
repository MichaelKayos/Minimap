import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({ userData: '', sent: [] as unknown[], item: { checked: true } as { checked: boolean } | null }))
vi.mock('electron', () => ({
  app: { getPath: () => electron.userData },
  BrowserWindow: { getAllWindows: () => [{ webContents: {} }] },
  Menu: { getApplicationMenu: () => ({ getMenuItemById: () => electron.item }) }
}))
vi.mock('./logger', () => ({ logError: vi.fn() }))
vi.mock('./ipc/publish', () => ({ publish: (_target: unknown, _event: unknown, value: unknown) => electron.sent.push(value) }))

/** Ein frisches Modul: wie ein neuer Start der App. */
const fresh = async () => {
  vi.resetModules()
  return import('./sidebar-collapsed')
}

describe('Seitenleiste eingeklappt merken (app-rahmen/31)', () => {
  let file: string
  beforeEach(() => {
    electron.userData = mkdtempSync(join(tmpdir(), 'minimap-eingeklappt-'))
    electron.sent = []
    electron.item = { checked: true }
    file = join(electron.userData, 'settings.json')
  })
  afterEach(() => rmSync(electron.userData, { recursive: true, force: true }))

  it('ist ohne Datei offen', async () => {
    expect((await fresh()).sidebarCollapsed()).toBe(false)
  })

  it('schreibt in die vorhandene Datei, ohne andere Einträge zu verlieren, meldet es und liest es nach dem Neustart', async () => {
    writeFileSync(file, JSON.stringify({ anderes: 1 }))
    const first = await fresh()
    first.setSidebarCollapsed(true)
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ anderes: 1, sidebarCollapsed: true })
    expect(electron.sent).toEqual([true])
    const second = await fresh()
    expect(second.sidebarCollapsed()).toBe(true)
    second.setSidebarCollapsed(false)
    expect((await fresh()).sidebarCollapsed()).toBe(false)
  })

  it('meldet nichts, wenn sich der Stand nicht ändert', async () => {
    const module = await fresh()
    module.setSidebarCollapsed(false)
    module.setSidebarCollapsed(true)
    module.setSidebarCollapsed(true)
    expect(electron.sent).toEqual([true])
  })

  it('hält das Häkchen im Menü im Gleichschritt: Häkchen heißt „zu sehen“', async () => {
    const module = await fresh()
    module.setSidebarCollapsed(true)
    expect(electron.item?.checked).toBe(false)
    module.setSidebarCollapsed(false)
    expect(electron.item?.checked).toBe(true)
    // Electron legt das Häkchen beim Klick selbst um; der Abgleich holt es zurück.
    electron.item!.checked = false
    module.syncSidebarMenuItem()
    expect(electron.item?.checked).toBe(true)
  })

  it('übersteht ein Menü ohne den Eintrag', async () => {
    electron.item = null
    const module = await fresh()
    expect(() => module.setSidebarCollapsed(true)).not.toThrow()
  })

  it('ignoriert ungültige Werte und eine kaputte Datei', async () => {
    writeFileSync(file, JSON.stringify({ sidebarCollapsed: 'ja' }))
    expect((await fresh()).sidebarCollapsed()).toBe(false)
    writeFileSync(file, '{kaputt')
    expect((await fresh()).sidebarCollapsed()).toBe(false)
  })
})
