import { jsonWindowProfile } from '@src/main/adapters/app-data/window-profile'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeWindow } from '../../fake-window'

const folder = { userData: '' }
/** Ein Bildschirm, wie `AppShell.workAreas` ihn meldet. */
const workAreas = [{ x: 0, y: 0, width: 1920, height: 1040 }]
/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

import { createAppData } from '@src/main/adapters/app-data'
import { rememberWindowState as remember, windowStateOf as stateOf } from '@src/main/windows/window-state-store'

const appData = createAppData((name) => `${folder.userData}/${name}`)
const windowStateOf = (path: string) => stateOf(jsonWindowProfile(appData, log).bounds, path, workAreas, log)
const rememberWindowState = (path: string, window: Parameters<typeof remember>[2]) =>
  remember(jsonWindowProfile(appData, log).bounds, path, window, log)

const file = () => join(folder.userData, 'window-state.json')

beforeEach(() => {
  folder.userData = mkdtempSync(join(tmpdir(), 'minimap-fensterlage-'))
  log.error.mockClear()
})
afterEach(() => rmSync(folder.userData, { recursive: true, force: true }))

describe('Fensterlage je Umgebung', () => {
  it('liefert ohne Datei die Standardgröße', () => {
    expect(windowStateOf('/a')).toEqual({ width: 1200, height: 800, maximized: false })
  })

  it('nimmt bei kaputtem Inhalt der Datei die Standardgröße', () => {
    for (const content of ['{ kein json', '[1,2]', '{"/a": "groß"}', '{"/a": {"width": "x", "height": 5}}']) {
      writeFileSync(file(), content)
      expect(windowStateOf('/a')).toEqual({ width: 1200, height: 800, maximized: false })
    }
  })

  it('ignoriert eine Lage mit falschen Typen und behält die Größe', () => {
    writeFileSync(
      file(),
      JSON.stringify({ version: 1, '/a': { x: 'links', y: null, width: 900, height: 600, maximized: 'ja' } })
    )
    expect(windowStateOf('/a')).toEqual({ width: 900, height: 600, maximized: false })
  })

  it('merkt beim Schließen die Lage je Umgebung und gibt sie wieder', () => {
    const one = createFakeWindow({ bounds: { x: 10, y: 20, width: 1000, height: 700 } })
    const two = createFakeWindow({ bounds: { x: 50, y: 60, width: 900, height: 600 } })
    rememberWindowState('/a', one)
    rememberWindowState('/b', two)
    one.close()
    two.close()
    expect(windowStateOf('/a')).toEqual({ x: 10, y: 20, width: 1000, height: 700, maximized: false })
    expect(windowStateOf('/b')).toEqual({ x: 50, y: 60, width: 900, height: 600, maximized: false })
    expect(windowStateOf('/c')).toEqual({ width: 1200, height: 800, maximized: false })
  })

  it('maximiert zählt die Lage davor', () => {
    const window = createFakeWindow({
      bounds: { x: 0, y: 0, width: 1920, height: 1040 },
      normalBounds: { x: 100, y: 100, width: 800, height: 600 },
      maximized: true
    })
    rememberWindowState('/a', window)
    window.close()
    expect(windowStateOf('/a')).toEqual({ x: 100, y: 100, width: 800, height: 600, maximized: true })
  })

  it('behält die Einträge anderer Umgebungen und überschreibt den eigenen', () => {
    writeFileSync(file(), JSON.stringify({ '/x': { x: 1, y: 1, width: 700, height: 500, maximized: false } }))
    const window = createFakeWindow({ bounds: { x: 5, y: 5, width: 1100, height: 750 } })
    rememberWindowState('/a', window)
    window.close()
    expect(Object.keys(JSON.parse(readFileSync(file(), 'utf8')))).toEqual(['version', '/x', '/a'])
    expect(windowStateOf('/x').width).toBe(700)
  })

  it('schreibt nichts vor dem Schließen', () => {
    rememberWindowState('/a', createFakeWindow())
    expect(() => readFileSync(file())).toThrow()
  })

  it('meldet einen Schreibfehler, statt das Schließen zu stören', () => {
    folder.userData = join(folder.userData, 'datei')
    writeFileSync(folder.userData, 'x')
    const window = createFakeWindow()
    rememberWindowState('/a', window)
    expect(() => window.close()).not.toThrow()
    expect(log.error).toHaveBeenCalledWith('window-state.write', expect.anything())
  })
})
