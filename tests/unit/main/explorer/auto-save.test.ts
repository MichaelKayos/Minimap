import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '../../../../src/main/adapters/app-data'
import { createAutoSave, type AutoSave } from '../../../../src/main/explorer/auto-save'

const electron = vi.hoisted(() => ({ userData: '' }))
const broadcast = vi.fn()
/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

let folder: string
let file: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-autosave-'))
  file = join(folder, 'settings.json')
  electron.userData = folder
  broadcast.mockClear()
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

/** Ein frischer Schalter: wie ein neuer Start der App. */
const load = async (): Promise<AutoSave> =>
  createAutoSave({ appData: createAppData((name) => `${electron.userData}/${name}`), broadcast, log })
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
    expect(settings()).toEqual({ version: 1, language: 'de', autoSave: true })
    expect(autoSaveOn()).toBe(true)
    setAutoSave(false)
    expect(settings()).toEqual({ version: 1, language: 'de', autoSave: false })
  })

  it('legt die Datei an, wenn es sie noch nicht gibt, und übersteht ein Neuladen', async () => {
    const first = await load()
    first.setAutoSave(true)
    expect(settings()).toEqual({ version: 1, autoSave: true })
    expect((await load()).autoSaveOn()).toBe(true)
  })

  it('meldet die Änderung allen Fenstern', async () => {
    ;(await load()).setAutoSave(true)
    expect(broadcast).toHaveBeenCalledExactlyOnceWith(expect.anything(), true)
  })

  it('schreibt nichts, wenn sich die Wahl nicht ändert, meldet sie aber', async () => {
    ;(await load()).setAutoSave(false)
    expect(() => readFileSync(file)).toThrow()
    expect(broadcast).toHaveBeenCalledOnce()
  })
})
