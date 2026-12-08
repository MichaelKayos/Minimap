import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({
  userData: '',
  windows: [] as { webContents: object }[]
}))
vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows: () => electron.windows }
}))
vi.mock('./app-files', () => ({
  appFile: (name: string) => `${electron.userData}/${name}`,
  SETTINGS_FILE: 'settings.json'
}))
const publish = vi.hoisted(() => vi.fn())
vi.mock('./ipc/publish', () => ({ publish }))
vi.mock('./logger', () => ({ logError: vi.fn() }))

let folder: string
let file: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-autosave-'))
  file = join(folder, 'settings.json')
  electron.userData = folder
  electron.windows = []
  publish.mockClear()
  // Der Schalter merkt sich seinen Stand im Modul.
  vi.resetModules()
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const load = (): Promise<typeof import('./auto-save')> => import('./auto-save')
const settings = (): Record<string, unknown> => JSON.parse(readFileSync(file, 'utf8'))

describe('Schalter „Automatisch speichern“', () => {
  it('ist ohne Einstellungen aus', async () => {
    expect((await load()).autoSaveOn()).toBe(false)
  })

  it('liest den Schalter aus settings.json', async () => {
    writeFileSync(file, JSON.stringify({ autoSave: true }))
    expect((await load()).autoSaveOn()).toBe(true)
  })

  it('nur ein echtes true schaltet ein', async () => {
    writeFileSync(file, JSON.stringify({ autoSave: 'ja' }))
    expect((await load()).autoSaveOn()).toBe(false)
  })

  it('schreibt die Wahl in settings.json und behält andere Einträge', async () => {
    writeFileSync(file, JSON.stringify({ language: 'de', autoSave: false }))
    const { setAutoSave, autoSaveOn } = await load()
    setAutoSave(true)
    expect(settings()).toEqual({ language: 'de', autoSave: true })
    expect(autoSaveOn()).toBe(true)
    setAutoSave(false)
    expect(settings()).toEqual({ language: 'de', autoSave: false })
  })

  it('legt die Datei an, wenn es sie noch nicht gibt, und übersteht ein Neuladen', async () => {
    const first = await load()
    first.setAutoSave(true)
    expect(settings()).toEqual({ autoSave: true })
    vi.resetModules()
    expect((await load()).autoSaveOn()).toBe(true)
  })

  it('meldet die Änderung allen Fenstern', async () => {
    const one = { webContents: {} }
    const two = { webContents: {} }
    electron.windows = [one, two]
    ;(await load()).setAutoSave(true)
    expect(publish).toHaveBeenCalledTimes(2)
    expect(publish).toHaveBeenCalledWith(one.webContents, expect.anything(), true)
    expect(publish).toHaveBeenCalledWith(two.webContents, expect.anything(), true)
  })

  it('schreibt nichts, wenn sich die Wahl nicht ändert, meldet sie aber', async () => {
    electron.windows = [{ webContents: {} }]
    ;(await load()).setAutoSave(false)
    expect(() => readFileSync(file)).toThrow()
    expect(publish).toHaveBeenCalledOnce()
  })
})
