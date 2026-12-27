import { jsonRecents } from '@src/main/adapters/app-data/recents'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isRecentEnvironment,
  listRecentEnvironments,
  markMissing,
  toEnvironment
} from '@src/main/environment/recent-environments'
import { createAppData } from '@src/main/adapters/app-data'
import type { AppData } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'

let folder: string
let file: string
let data: AppData

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-recent-'))
  file = join(folder, 'environments.json')
  data = createAppData((name) => join(folder, name))
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})

describe('toEnvironment', () => {
  it('nennt die Umgebung nach ihrem Ordner', () => {
    expect(toEnvironment('/Users/ich/projekt')).toEqual({ path: '/Users/ich/projekt', name: 'projekt' })
  })

  it('nennt die Wurzel nach ihrem Pfad, weil sie keinen Ordnernamen hat', () => {
    expect(toEnvironment('/')).toEqual({ path: '/', name: '/' })
  })
})

describe('listRecentEnvironments', () => {
  it('ist ohne Datei leer', () => {
    expect(listRecentEnvironments(jsonRecents(data).environments)).toEqual([])
  })

  it('ist bei kaputtem Inhalt leer', () => {
    writeFileSync(file, '{ kein json')

    expect(listRecentEnvironments(jsonRecents(data).environments)).toEqual([])
  })

  it('übergeht Einträge ohne Pfad oder Zeit und nennt die neueste zuerst', () => {
    writeFileSync(
      file,
      JSON.stringify([
        { path: '/a', openedAt: 1 },
        { path: '/b' },
        { openedAt: 5 },
        'unsinn',
        null,
        { path: '/c', openedAt: 3 }
      ])
    )

    expect(listRecentEnvironments(jsonRecents(data).environments)).toEqual([
      { path: '/c', name: 'c', openedAt: 3 },
      { path: '/a', name: 'a', openedAt: 1 }
    ])
  })
})

describe('rememberEnvironment', () => {
  it('setzt eine Umgebung nach vorn und führt sie nur einmal', () => {
    vi.useFakeTimers()
    vi.setSystemTime(100)
    jsonRecents(data).environments.remember('/a', Date.now())
    vi.setSystemTime(200)
    jsonRecents(data).environments.remember('/b', Date.now())
    vi.setSystemTime(300)
    jsonRecents(data).environments.remember('/a', Date.now())

    expect(listRecentEnvironments(jsonRecents(data).environments)).toEqual([
      { path: '/a', name: 'a', openedAt: 300 },
      { path: '/b', name: 'b', openedAt: 200 }
    ])
  })

  it('speichert je Eintrag nur Pfad und Zeit', () => {
    vi.useFakeTimers()
    vi.setSystemTime(100)
    jsonRecents(data).environments.remember('/a', Date.now())

    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      version: 1,
      entries: [{ path: '/a', openedAt: 100 }]
    })
  })
})

describe('forgetEnvironment', () => {
  it('nimmt nur diesen Pfad aus der Liste', () => {
    jsonRecents(data).environments.remember('/a', Date.now())
    jsonRecents(data).environments.remember('/b', Date.now())

    jsonRecents(data).environments.forget('/a')

    expect(listRecentEnvironments(jsonRecents(data).environments).map(({ path }) => path)).toEqual(['/b'])
  })

  it('lässt die Datei bei einem unbekannten Pfad unberührt', () => {
    writeFileSync(file, '[{"path":"/a","openedAt":1}, "fremd"]')

    expect(jsonRecents(data).environments.forget('/gibt-es-nicht')).toEqual({ value: undefined })

    expect(readFileSync(file, 'utf8')).toBe('[{"path":"/a","openedAt":1}, "fremd"]')
  })

  it('gibt den entfernten Eintrag zurück, damit nur er sich zurückholen lässt', () => {
    writeFileSync(file, '[{"path":"/a","openedAt":7}]')

    expect(jsonRecents(data).environments.forget('/a')).toEqual({ value: { path: '/a', openedAt: 7 } })
  })
})

describe('isRecentEnvironment', () => {
  it('kennt nur Pfade aus der Liste', () => {
    jsonRecents(data).environments.remember('/a', Date.now())

    expect(isRecentEnvironment(jsonRecents(data).environments, '/a')).toBe(true)
    expect(isRecentEnvironment(jsonRecents(data).environments, '/b')).toBe(false)
    expect(isRecentEnvironment(jsonRecents(data).environments, '\\\\server\\freigabe')).toBe(false)
  })
})

describe('restoreEnvironment (U19)', () => {
  it('stellt einen entfernten Eintrag mit seiner alten Zeit wieder her', () => {
    vi.useFakeTimers()
    vi.setSystemTime(100)
    jsonRecents(data).environments.remember('/a', Date.now())
    vi.setSystemTime(200)
    jsonRecents(data).environments.remember('/b', Date.now())
    jsonRecents(data).environments.forget('/a')

    jsonRecents(data).environments.restore({ path: absolutePath('/a'), openedAt: 100 })

    expect(listRecentEnvironments(jsonRecents(data).environments)).toEqual([
      { path: '/b', name: 'b', openedAt: 200 },
      { path: '/a', name: 'a', openedAt: 100 }
    ])
  })

  it('führt einen Eintrag, der inzwischen wieder da ist, nur einmal', () => {
    vi.useFakeTimers()
    vi.setSystemTime(300)
    jsonRecents(data).environments.remember('/a', Date.now())

    jsonRecents(data).environments.restore({ path: absolutePath('/a'), openedAt: 100 })

    expect(listRecentEnvironments(jsonRecents(data).environments)).toEqual([{ path: '/a', name: 'a', openedAt: 300 }])
  })
})

describe('markMissing (U19)', () => {
  it('markiert nur Einträge, deren Ordner fehlt', () => {
    const list = [
      { path: '/da', name: 'da', openedAt: 2 },
      { path: '/weg', name: 'weg', openedAt: 1 }
    ]

    expect(markMissing(list, (path) => path === '/da')).toEqual([
      { path: '/da', name: 'da', openedAt: 2 },
      { path: '/weg', name: 'weg', openedAt: 1, missing: true }
    ])
  })
})

describe('Sandbox-Projekte in der Liste (ADR 0048)', () => {
  const sandbox = { createdAt: new Date(2026, 11, 22, 14, 5).getTime() }
  const path = absolutePath('/sandboxes/sandbox-abc234')

  it('nennt sie nach Datum und Uhrzeit, behält das beim nächsten Öffnen und beim Zurückholen', () => {
    const recents = jsonRecents(data).environments
    recents.remember(path, 1, sandbox)
    recents.remember('/projekt', 2)
    const names = () => listRecentEnvironments(recents).map(({ name }) => name)
    expect(names()).toEqual(['projekt', 'Sandbox · 22.12.2026 14:05'])
    recents.remember(path, 3)
    expect(names()).toEqual(['Sandbox · 22.12.2026 14:05', 'projekt'])
    const removed = recents.forget(path)
    if (!('value' in removed) || !removed.value) throw new Error('nicht entfernt')
    expect(names()).toEqual(['projekt'])
    recents.restore(removed.value)
    expect(names()).toEqual(['Sandbox · 22.12.2026 14:05', 'projekt'])
    // An einem gewöhnlichen Ordner steht nichts davon.
    expect(JSON.parse(readFileSync(file, 'utf8')).entries).toEqual([
      { path: '/projekt', openedAt: 2 },
      { path, openedAt: 3, sandbox }
    ])
  })

  it('kennzeichnet nur sie und liest alte Einträge ohne die Angabe weiter', () => {
    const entries = [
      { path: '/alt', openedAt: 2 },
      { path, openedAt: 1, sandbox }
    ]
    writeFileSync(file, JSON.stringify(entries))
    expect(listRecentEnvironments(jsonRecents(data).environments)).toEqual([
      { path: '/alt', name: 'alt', openedAt: 2 },
      { path, name: 'Sandbox · 22.12.2026 14:05', openedAt: 1, sandbox: true }
    ])
    // Mit dem Eintrag geht auch die Kennzeichnung (sandbox-projekt/04 vergisst ihn beim Löschen).
    jsonRecents(data).environments.forget(path)
    expect(readFileSync(file, 'utf8')).not.toContain('sandbox')
  })

  it('behält einen Eintrag mit unbrauchbaren Angaben als gewöhnlichen Ordner', () => {
    writeFileSync(file, JSON.stringify([{ path, openedAt: 1, sandbox: { createdAt: 'gestern' } }]))
    expect(listRecentEnvironments(jsonRecents(data).environments)).toEqual([
      { path, name: 'sandbox-abc234', openedAt: 1 }
    ])
  })
})
