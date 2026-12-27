import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import { contentIn, failingAppData, memoryAppData } from '@tests/fakes/app-data'

const folders: string[] = []
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/** Der Adapter über einem leeren Ordner. */
function onDisk(): AppData {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-app-data-fake-'))
  folders.push(folder)
  return createAppData((file) => join(folder, file), { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() })
}

// Dieselben Fälle für den Fake und den Adapter: Der Fake verhält sich, wie die Aufrufer den Adapter sehen.
describe.each([
  { name: 'Fake im Speicher', make: (): AppData => memoryAppData().appData },
  { name: 'Adapter auf der Platte', make: onDisk }
])('App-Daten: $name', ({ make }) => {
  it('setzt Schlüssel und lässt die übrigen stehen; undefined entfernt einen', () => {
    const appData = make()
    appData.setKey(APP_FILES.newSession, '/a', { folder: '' })
    appData.setKey(APP_FILES.newSession, '/b', { folder: 'x' })
    appData.setKey(APP_FILES.newSession, '/a', undefined)
    expect(contentIn(appData, APP_FILES.newSession)).toEqual({ '/b': { folder: 'x' } })
  })

  it('ändert die Datei mit update aus ihrem Inhalt; ohne Datei ist er undefined', () => {
    const appData = make()
    expect(appData.read(APP_FILES.environments)).toEqual({ ok: true, value: undefined })
    appData.update(APP_FILES.environments, (current) => {
      expect(current).toBeUndefined()
      return { entries: [1] }
    })
    expect(contentIn(appData, APP_FILES.environments)).toEqual({ entries: [1] })
  })

  it('gibt Kopien: Wer das Gelesene ändert, ändert die Datei nicht', () => {
    const appData = make()
    appData.setKey(APP_FILES.autopilot, '/repo', { on: true })
    const read = contentIn(appData, APP_FILES.autopilot)!
    read['/repo'] = { on: false }
    expect(contentIn(appData, APP_FILES.autopilot)).toEqual({ '/repo': { on: true } })
  })

  it('behält nach einem abgewiesenen Update die letzte Fassung', () => {
    const data = make()
    data.setKey(APP_FILES.reviewNotes, 'demo', 1)
    expect(data.update(APP_FILES.reviewNotes, () => undefined)).toEqual({ ok: false, reason: 'unchanged' })
    expect(contentIn(data, APP_FILES.reviewNotes)).toEqual({ demo: 1 })
  })
})

describe('App-Daten, die scheitern (Fake)', () => {
  it.each(['io', 'corrupt', 'unsupported-version'] as const)(
    'nennt beim Lesen und Schreiben den Grund %s',
    (reason) => {
      const broken = failingAppData({ read: reason, write: reason })
      const failed = { ok: false, reason }
      expect(broken.read(APP_FILES.settings)).toEqual(failed)
      expect(broken.setKey(APP_FILES.settings, 'k', 1)).toEqual(failed)
      expect(broken.update(APP_FILES.settings, () => ({}))).toEqual(failed)
    }
  )
})
