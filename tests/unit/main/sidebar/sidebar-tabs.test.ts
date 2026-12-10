import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '../../../../src/main/adapters/app-data'
import { createSidebarTabs } from '../../../../src/main/sidebar/sidebar-tabs'

const electron = vi.hoisted(() => ({ userData: '' }))
/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

/** Ein frisches Modul: wie ein neuer Start der App. */
const fresh = async () =>
  createSidebarTabs(
    createAppData((name) => `${electron.userData}/${name}`),
    log
  )

describe('Reiter der Seitenleiste je Ordner merken (session-baum-seitenleiste/42, technik/144)', () => {
  let file: string
  beforeEach(() => {
    electron.userData = mkdtempSync(join(tmpdir(), 'minimap-reiter-'))
    file = join(electron.userData, 'settings.json')
  })
  afterEach(() => rmSync(electron.userData, { recursive: true, force: true }))

  it('ist ohne Datei leer', async () => {
    expect((await fresh()).sidebarTabs()).toEqual({})
  })

  it('schreibt je Ordner in die vorhandene Datei, ohne andere Einträge zu verlieren, und liest es nach dem Neustart', async () => {
    writeFileSync(file, JSON.stringify({ anderes: 1 }))
    const first = await fresh()
    first.setSidebarTab('/projekte/a', 'sessions')
    first.setSidebarTab('/projekte/b', 'explorer')
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      version: 1,
      anderes: 1,
      sidebarTabs: { '/projekte/a': 'sessions', '/projekte/b': 'explorer' }
    })
    expect((await fresh()).sidebarTabs()).toEqual({ '/projekte/a': 'sessions', '/projekte/b': 'explorer' })
  })

  it('schreibt nicht, wenn sich der Reiter des Ordners nicht ändert', async () => {
    const module = await fresh()
    module.setSidebarTab('/projekte/a', 'sessions')
    writeFileSync(file, JSON.stringify({ sidebarTabs: { '/projekte/a': 'sessions' } }))
    module.setSidebarTab('/projekte/a', 'sessions')
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ sidebarTabs: { '/projekte/a': 'sessions' } })
  })

  it('ignoriert ungültige Reiter und eine kaputte Datei', async () => {
    writeFileSync(
      file,
      JSON.stringify({ sidebarTabs: { '/projekte/a': 'sessions', '/projekte/b': 'irgendwas', '/projekte/c': 3 } })
    )
    expect((await fresh()).sidebarTabs()).toEqual({ '/projekte/a': 'sessions' })
    writeFileSync(file, '{kaputt')
    expect((await fresh()).sidebarTabs()).toEqual({})
  })
})
