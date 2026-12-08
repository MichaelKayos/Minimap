import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({ userData: '', sent: [] as unknown[] }))
vi.mock('../../../src/main/app-data', async () => {
  const { createAppData } = await import('../../../src/main/adapters/app-data')
  return { appData: () => createAppData((name) => `${electron.userData}/${name}`) }
})
vi.mock('../../../src/main/logger', () => ({ logError: vi.fn() }))
vi.mock('../../../src/main/ipc/publish', () => ({ broadcast: (_event: unknown, value: unknown) => electron.sent.push(value) }))

/** Ein frisches Modul: wie ein neuer Start der App. */
const fresh = async () => {
  vi.resetModules()
  return import('../../../src/main/sidebar-collapsed')
}

describe('Seitenleiste eingeklappt merken (app-rahmen/31)', () => {
  let file: string
  beforeEach(() => {
    electron.userData = mkdtempSync(join(tmpdir(), 'minimap-eingeklappt-'))
    electron.sent = []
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

  it('meldet dem Menü jeden Stand, auch ohne Änderung: Electron legt das Häkchen beim Klick selbst um', async () => {
    const module = await fresh()
    const shown: boolean[] = []
    const stop = module.onSidebarCollapsedSet(() => shown.push(module.sidebarCollapsed()))
    module.setSidebarCollapsed(true)
    module.setSidebarCollapsed(true)
    module.setSidebarCollapsed(false)
    expect(shown).toEqual([true, true, false])
    stop()
    module.setSidebarCollapsed(true)
    expect(shown).toHaveLength(3)
  })

  it('ignoriert ungültige Werte und eine kaputte Datei', async () => {
    writeFileSync(file, JSON.stringify({ sidebarCollapsed: 'ja' }))
    expect((await fresh()).sidebarCollapsed()).toBe(false)
    writeFileSync(file, '{kaputt')
    expect((await fresh()).sidebarCollapsed()).toBe(false)
  })
})
