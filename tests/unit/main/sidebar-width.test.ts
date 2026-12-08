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
  return import('../../../src/main/sidebar-width')
}

describe('Breite der Seitenleiste merken (session-baum-seitenleiste/42)', () => {
  let file: string
  beforeEach(() => {
    electron.userData = mkdtempSync(join(tmpdir(), 'minimap-breite-'))
    electron.sent = []
    file = join(electron.userData, 'settings.json')
  })
  afterEach(() => rmSync(electron.userData, { recursive: true, force: true }))

  it('hat ohne Datei keine Breite', async () => {
    expect((await fresh()).sidebarWidth()).toBeUndefined()
  })

  it('schreibt in die vorhandene Datei, ohne andere Einträge zu verlieren, meldet es und liest es nach dem Neustart', async () => {
    writeFileSync(file, JSON.stringify({ anderes: 1 }))
    const first = await fresh()
    first.setSidebarWidth(320)
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ anderes: 1, sidebarWidth: 320 })
    expect(electron.sent).toEqual([320])
    expect((await fresh()).sidebarWidth()).toBe(320)
  })

  it('meldet nichts, wenn sich die Breite nicht ändert', async () => {
    const module = await fresh()
    module.setSidebarWidth(300)
    module.setSidebarWidth(300)
    expect(electron.sent).toEqual([300])
  })

  it('rundet und begrenzt gelesene Werte auf 200 bis 480', async () => {
    writeFileSync(file, JSON.stringify({ sidebarWidth: 900 }))
    expect((await fresh()).sidebarWidth()).toBe(480)
    writeFileSync(file, JSON.stringify({ sidebarWidth: 10 }))
    expect((await fresh()).sidebarWidth()).toBe(200)
    writeFileSync(file, JSON.stringify({ sidebarWidth: 300.6 }))
    expect((await fresh()).sidebarWidth()).toBe(301)
  })

  it('ignoriert ungültige Werte und eine kaputte Datei', async () => {
    writeFileSync(file, JSON.stringify({ sidebarWidth: 'breit' }))
    expect((await fresh()).sidebarWidth()).toBeUndefined()
    writeFileSync(file, '{ kaputt')
    expect((await fresh()).sidebarWidth()).toBeUndefined()
  })
})
