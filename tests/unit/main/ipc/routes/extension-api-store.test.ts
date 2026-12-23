import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Einstellungen und Daten einer Erweiterung in den Nutzerdaten (erweiterungen/09, Q18) mit dem echten Adapter der
 * App-Daten: Der Adapter setzt in jede Datei `version` (die Fassung der App) und nimmt sie beim Lesen weg. Darum liegen
 * die Werte der Erweiterung unter einem eigenen Schlüssel (`settings`, `data`): Ein Schlüssel `version` der Erweiterung
 * überschreibt so nicht die Fassung der Datei. Die ältere Form mit den Werten oben in der Datei liest der Speicher
 * weiter und schreibt sie beim nächsten Speichern in die neue.
 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { extensionStore } from '@src/main/ipc/routes/extension-api-store'
import { memoryFiles } from '@tests/fakes/memory-files'

let folder: string

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-extension-store-'))
})

afterEach(() => rm(folder, { recursive: true, force: true }))

const store = () =>
  extensionStore({
    extensionProfile: jsonExtensions(
      createAppData((file) => join(folder, file)),
      { error: () => {} }
    ),
    files: memoryFiles({})
  })

const onDisk = async (file: string) => JSON.parse(await readFile(join(folder, file), 'utf8')) as unknown

describe('Ablage der Erweiterung in den Nutzerdaten (erweiterungen/09, Q18)', () => {
  it('ein Schlüssel `version` der Erweiterung überschreibt nicht die Fassung der Datei', async () => {
    const own = store()
    expect(own.setAppSetting('probe', 'version', 5)).toEqual({ saved: true })
    expect(own.setAppSetting('probe', 'grenze', 3)).toEqual({ saved: true })
    expect((await own.settings('probe', false)).app).toEqual({ version: 5, grenze: 3 })
    expect(await onDisk('extension-data/probe/settings.json')).toEqual({
      version: 1,
      settings: { version: 5, grenze: 3 }
    })

    expect(own.saveData('probe', { version: 9, zahl: 1 })).toEqual({ saved: true })
    expect(own.saveData('probe', { version: 9, zahl: 2 })).toEqual({ saved: true })
    expect(own.loadData('probe')).toEqual({ data: { version: 9, zahl: 2 } })
    expect(await onDisk('extension-data/probe/data.json')).toEqual({ version: 1, data: { version: 9, zahl: 2 } })
  })

  it('liest die ältere Form mit den Werten oben in der Datei und schreibt sie in die neue', async () => {
    await mkdir(join(folder, 'extension-data', 'probe'), { recursive: true })
    await writeFile(join(folder, 'extension-data/probe/settings.json'), JSON.stringify({ version: 1, grenze: 3 }))
    await writeFile(join(folder, 'extension-data/probe/data.json'), JSON.stringify({ version: 1, zahl: 1 }))
    const own = store()

    expect((await own.settings('probe', false)).app).toEqual({ grenze: 3 })
    expect(own.loadData('probe')).toEqual({ data: { zahl: 1 } })
    expect(own.setAppSetting('probe', 'nurOffen', true)).toEqual({ saved: true })
    expect(await onDisk('extension-data/probe/settings.json')).toEqual({
      version: 1,
      settings: { grenze: 3, nurOffen: true }
    })
  })

  it('eine Datei einer neueren Fassung bleibt unverändert, und das Speichern meldet failed', async () => {
    await mkdir(join(folder, 'extension-data', 'probe'), { recursive: true })
    await writeFile(join(folder, 'extension-data/probe/data.json'), JSON.stringify({ version: 2, data: {} }))
    const own = store()

    expect(own.saveData('probe', { zahl: 1 })).toEqual({ reason: 'failed' })
    expect(own.setAppSetting('probe', 'grenze', 3)).toEqual({ saved: true })
    expect(await onDisk('extension-data/probe/data.json')).toEqual({ version: 2, data: {} })
  })
})
