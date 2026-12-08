import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { APP_FILES, type AppData } from '../../../../../src/main/ports/app-data'
import { createAppData } from '../../../../../src/main/adapters/app-data'

let folder: string
let data: AppData
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-app-data-'))
  data = createAppData((file) => join(folder, file))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const settingsFile = (): string => join(folder, 'settings.json')

describe('App-Daten über JSON-Dateien', () => {
  it('behält zwei Schlüssel derselben Datei, die direkt nacheinander gesetzt werden', () => {
    data.setKey(APP_FILES.settings, 'autoSave', true)
    data.setKey(APP_FILES.settings, 'sidebarWidth', 320)

    expect(JSON.parse(readFileSync(settingsFile(), 'utf8'))).toEqual({ autoSave: true, sidebarWidth: 320 })
    expect(readdirSync(folder)).toEqual(['settings.json'])
  })

  it('liest eine settings.json im heutigen Format und lässt beim Setzen alle anderen Werte stehen', () => {
    const today = {
      language: 'de',
      autoSave: true,
      sidebarWidth: 280,
      setupAutoOffer: false,
      setupHintDismissed: ['/a'],
      setupOffered: ['/a', '/b'],
      workflowOpenOnly: false,
      workflowLayout: 'list',
      workflowTicketSession: true,
      workflowBugSession: false
    }
    writeFileSync(settingsFile(), JSON.stringify(today, null, 2))

    expect(data.read(APP_FILES.settings)).toEqual(today)
    data.setKey(APP_FILES.settings, 'language', 'en')
    expect(data.read(APP_FILES.settings)).toEqual({ ...today, language: 'en' })
    // Das Format bleibt: zwei Leerzeichen, kein Zeilenende am Schluss.
    expect(readFileSync(settingsFile(), 'utf8')).toBe(JSON.stringify({ ...today, language: 'en' }, null, 2))
  })

  it('entfernt einen Schlüssel mit undefined und lässt die übrigen stehen', () => {
    data.setKey(APP_FILES.newSession, '/a', { folder: '' })
    data.setKey(APP_FILES.newSession, '/b', { folder: 'x' })
    data.setKey(APP_FILES.newSession, '/a', undefined)

    expect(data.read(APP_FILES.newSession)).toEqual({ '/b': { folder: 'x' } })
  })

  it('ersetzt die ganze Datei, auch durch eine Liste', () => {
    data.replace(APP_FILES.environments, [{ path: '/a', openedAt: 1 }])
    data.replace(APP_FILES.environments, [{ path: '/b', openedAt: 2 }])

    expect(data.read(APP_FILES.environments)).toEqual([{ path: '/b', openedAt: 2 }])
  })

  it('liest ohne Datei und bei Inhalt, der kein JSON ist, undefined; ein Schlüssel ersetzt dann nur diesen Inhalt', () => {
    expect(data.read(APP_FILES.settings)).toBeUndefined()
    writeFileSync(settingsFile(), '{ kaputt')
    expect(data.read(APP_FILES.settings)).toBeUndefined()

    data.setKey(APP_FILES.settings, 'autoSave', true)

    expect(data.read(APP_FILES.settings)).toEqual({ autoSave: true })
  })

  it('wirft bei einer Datei, die nicht lesbar ist, und überschreibt sie nicht', () => {
    // Ein Ordner statt der Datei: Lesen schlägt mit EISDIR fehl, nicht mit ENOENT.
    mkdirSync(settingsFile())

    expect(() => data.read(APP_FILES.settings)).toThrow()
    expect(() => data.setKey(APP_FILES.settings, 'autoSave', true)).toThrow()
    expect(readdirSync(folder)).toEqual(['settings.json'])
  })

  it('nimmt einen Inhalt, der kein Objekt ist, beim Setzen eines Schlüssels als leeres Objekt', () => {
    writeFileSync(settingsFile(), '[1, 2]')

    data.setKey(APP_FILES.settings, 'autoSave', true)

    expect(data.read(APP_FILES.settings)).toEqual({ autoSave: true })
  })
})
