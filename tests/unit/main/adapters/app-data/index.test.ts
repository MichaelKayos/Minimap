import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import { createAppData } from '@src/main/adapters/app-data'
import { contentIn } from '@tests/fakes/app-data'

let folder: string
let data: AppData
const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-app-data-'))
  log.error.mockClear()
  log.info.mockClear()
  data = createAppData((file) => join(folder, file), log)
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const settingsFile = (): string => join(folder, 'settings.json')

describe('App-Daten über JSON-Dateien', () => {
  it('behält zwei Schlüssel derselben Datei, die direkt nacheinander gesetzt werden', () => {
    data.setKey(APP_FILES.settings, 'autoSave', true)
    data.setKey(APP_FILES.settings, 'sidebarWidth', 320)

    expect(JSON.parse(readFileSync(settingsFile(), 'utf8'))).toEqual({ version: 1, autoSave: true, sidebarWidth: 320 })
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

    expect(contentIn(data, APP_FILES.settings)).toEqual(today)
    data.setKey(APP_FILES.settings, 'language', 'en')
    expect(contentIn(data, APP_FILES.settings)).toEqual({ ...today, language: 'en' })
    // Das Format bleibt: zwei Leerzeichen, kein Zeilenende am Schluss; `version` steht vorn.
    expect(readFileSync(settingsFile(), 'utf8')).toBe(JSON.stringify({ version: 1, ...today, language: 'en' }, null, 2))
  })

  it('entfernt einen Schlüssel mit undefined und lässt die übrigen stehen', () => {
    data.setKey(APP_FILES.newSession, '/a', { folder: '' })
    data.setKey(APP_FILES.newSession, '/b', { folder: 'x' })
    data.setKey(APP_FILES.newSession, '/a', undefined)

    expect(contentIn(data, APP_FILES.newSession)).toEqual({ '/b': { folder: 'x' } })
  })

  it('ändert die Datei mit update aus ihrem Inhalt', () => {
    data.update(APP_FILES.environments, (current) => {
      expect(current).toBeUndefined()
      return { entries: [{ path: '/a', openedAt: 1 }] }
    })
    data.update(APP_FILES.environments, () => ({ entries: [{ path: '/b', openedAt: 2 }] }))

    expect(contentIn(data, APP_FILES.environments)).toEqual({ entries: [{ path: '/b', openedAt: 2 }] })
  })

  // Jede Datei wird mit `flush` geschrieben; unter Last braucht das auf einem Windows-Rechner mehr als die Vorgabe.
  it(
    'schreibt in jede Datei `version`, bei setKey und update, und lässt sie die Aufrufer nicht sehen',
    { timeout: 30_000 },
    () => {
      const files = Object.values(APP_FILES)
      for (const file of files) data.setKey(file, 'k', 1)
      for (const file of files) {
        expect(JSON.parse(readFileSync(join(folder, file), 'utf8'))).toEqual({ version: 1, k: 1 })
        expect(contentIn(data, file)).toEqual({ k: 1 })
      }
      data.update(APP_FILES.windowState, () => ({ andere: 2 }))
      expect(JSON.parse(readFileSync(join(folder, 'window-state.json'), 'utf8'))).toEqual({ version: 1, andere: 2 })
      // Auch ein Ergebnis mit eigener `version` bleibt bei der Fassung der App.
      data.update(APP_FILES.windowState, () => ({ version: 0, andere: 3 }))
      expect(JSON.parse(readFileSync(join(folder, 'window-state.json'), 'utf8'))).toEqual({ version: 0, andere: 3 })
    }
  )

  it('liest die Liste der Fassung 1 von environments.json als Einträge und schreibt sie als Objekt', () => {
    writeFileSync(join(folder, 'environments.json'), JSON.stringify([{ path: '/a', openedAt: 1 }]))
    expect(data.read(APP_FILES.environments)).toEqual({
      ok: true,
      value: { entries: [{ path: '/a', openedAt: 1 }] }
    })
    data.update(APP_FILES.environments, (current) => current)
    expect(JSON.parse(readFileSync(join(folder, 'environments.json'), 'utf8'))).toEqual({
      version: 1,
      entries: [{ path: '/a', openedAt: 1 }]
    })
    expect(readdirSync(folder)).toEqual(['environments.json'])
  })

  it('liest ohne Datei undefined und bei Inhalt, der kein JSON ist, `corrupt`, ohne die Datei anzufassen', () => {
    expect(data.read(APP_FILES.settings)).toEqual({ ok: true, value: undefined })
    writeFileSync(settingsFile(), '{ kaputt')
    expect(data.read(APP_FILES.settings)).toEqual({ ok: false, reason: 'corrupt' })
    expect(readdirSync(folder)).toEqual(['settings.json'])
  })

  it('liest eine von Hand mit BOM gespeicherte Datei wie eine ohne und sichert sie nicht als kaputt', () => {
    writeFileSync(settingsFile(), `\uFEFF${JSON.stringify({ language: 'de' })}`)
    expect(data.read(APP_FILES.settings)).toEqual({ ok: true, value: { language: 'de' } })
    data.setKey(APP_FILES.settings, 'autoSave', true)
    expect(contentIn(data, APP_FILES.settings)).toEqual({ language: 'de', autoSave: true })
    expect(readdirSync(folder)).toEqual(['settings.json'])
  })

  it('sichert eine kaputte Datei vor dem Setzen eines Schlüssels und nennt sie im Protokoll', () => {
    writeFileSync(settingsFile(), '{')

    data.setKey(APP_FILES.settings, 'language', 'en')

    expect(contentIn(data, APP_FILES.settings)).toEqual({ language: 'en' })
    const backups = readdirSync(folder).filter((name) => name.startsWith('settings.json.corrupt-'))
    expect(backups).toHaveLength(1)
    const backup = join(folder, backups[0] ?? '')
    expect(readFileSync(backup, 'utf8')).toBe('{')
    expect(log.info).toHaveBeenCalledWith('app-data.corrupt', { file: settingsFile(), backup })
  })

  it('sichert eine kaputte Datei auch vor update', () => {
    writeFileSync(settingsFile(), '{')

    data.update(APP_FILES.settings, (current) => ({ gesehen: current }))

    expect(readdirSync(folder).some((name) => name.startsWith('settings.json.corrupt-'))).toBe(true)
    expect(contentIn(data, APP_FILES.settings)).toEqual({})
  })

  it('lässt eine Datei mit neuerer version unverändert', () => {
    const newer = JSON.stringify({ version: 2, language: 'de' })
    writeFileSync(settingsFile(), newer)
    const change = vi.fn(() => ({}))

    const refused = { ok: false, reason: 'unsupported-version' }
    expect(data.setKey(APP_FILES.settings, 'language', 'en')).toEqual(refused)
    expect(data.update(APP_FILES.settings, change)).toEqual(refused)

    expect(readFileSync(settingsFile(), 'utf8')).toBe(newer)
    expect(readdirSync(folder)).toEqual(['settings.json'])
    expect(change).not.toHaveBeenCalled()
    expect(data.read(APP_FILES.settings)).toEqual({ ok: false, reason: 'unsupported-version' })
  })

  it('meldet `io` bei einer Datei, die nicht lesbar ist, und überschreibt sie nicht', () => {
    // Ein Ordner statt der Datei: Lesen schlägt mit EISDIR fehl, nicht mit ENOENT.
    mkdirSync(settingsFile())

    const failed = { ok: false, reason: 'io' }
    expect(data.read(APP_FILES.settings)).toEqual(failed)
    expect(data.setKey(APP_FILES.settings, 'autoSave', true)).toEqual(failed)
    expect(data.update(APP_FILES.settings, () => ({}))).toEqual(failed)
    expect(readdirSync(folder)).toEqual(['settings.json'])
  })

  it('unterscheidet beim Lesen fehlende, beschädigte und unlesbare Dateien', () => {
    expect(data.read(APP_FILES.settings)).toEqual({ ok: true, value: undefined })
    writeFileSync(settingsFile(), '{')
    expect(data.read(APP_FILES.settings)).toEqual({ ok: false, reason: 'corrupt' })
    expect(readFileSync(settingsFile(), 'utf8')).toBe('{')

    rmSync(settingsFile())
    mkdirSync(settingsFile())
    expect(data.read(APP_FILES.settings)).toEqual({ ok: false, reason: 'io' })
    expect(log.error).toHaveBeenCalledOnce()
  })

  it.for([
    ['eine Liste', '[1, 2]'],
    ['eine Zahl', '7'],
    ['null', 'null'],
    ['ein Text', '"x"']
  ])('legt gültiges JSON in falscher Form (%s) wie eine kaputte Datei beiseite', ([, text]) => {
    writeFileSync(settingsFile(), text!)

    // Lesen rührt die Datei nicht an.
    expect(data.read(APP_FILES.settings)).toEqual({ ok: false, reason: 'corrupt' })
    expect(readdirSync(folder)).toEqual(['settings.json'])
    data.setKey(APP_FILES.settings, 'autoSave', true)

    expect(contentIn(data, APP_FILES.settings)).toEqual({ autoSave: true })
    const backups = readdirSync(folder).filter((name) => name.startsWith('settings.json.corrupt-'))
    expect(backups).toHaveLength(1)
    expect(readFileSync(join(folder, backups[0] ?? ''), 'utf8')).toBe(text)
    expect(log.info).toHaveBeenCalledWith('app-data.corrupt', expect.objectContaining({ reason: 'wrong-shape' }))
  })

  it('schreibt ein update, das kein Objekt liefert, nicht', () => {
    expect(() => data.update(APP_FILES.settings, () => [1])).toThrow(TypeError)
    expect(readdirSync(folder)).toEqual([])
  })
})

it('verweigert ungültige Versionspfade vor dem Zugriff auf das Dateisystem', () => {
  const pathOf = vi.fn(() => settingsFile())
  const store = createAppData(pathOf)
  expect(store.removeHistoryVersion('markdown-history/../v-falsch.json')).toEqual({ reason: 'unavailable' })
  expect(pathOf).not.toHaveBeenCalled()
})
