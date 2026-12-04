import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  forgetEnvironment,
  isRecentEnvironment,
  listRecentEnvironments,
  markMissing,
  rememberEnvironment,
  restoreEnvironment,
  toEnvironment
} from './recent-environments'

let folder: string
let file: string

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-recent-'))
  file = join(folder, 'environments.json')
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
    expect(listRecentEnvironments(file)).toEqual([])
  })

  it('ist bei kaputtem Inhalt leer', () => {
    writeFileSync(file, '{ kein json')

    expect(listRecentEnvironments(file)).toEqual([])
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

    expect(listRecentEnvironments(file)).toEqual([
      { path: '/c', name: 'c', openedAt: 3 },
      { path: '/a', name: 'a', openedAt: 1 }
    ])
  })
})

describe('rememberEnvironment', () => {
  it('setzt eine Umgebung nach vorn und führt sie nur einmal', () => {
    vi.useFakeTimers()
    vi.setSystemTime(100)
    rememberEnvironment(file, '/a')
    vi.setSystemTime(200)
    rememberEnvironment(file, '/b')
    vi.setSystemTime(300)
    rememberEnvironment(file, '/a')

    expect(listRecentEnvironments(file)).toEqual([
      { path: '/a', name: 'a', openedAt: 300 },
      { path: '/b', name: 'b', openedAt: 200 }
    ])
  })

  it('speichert je Eintrag nur Pfad und Zeit', () => {
    vi.useFakeTimers()
    vi.setSystemTime(100)
    rememberEnvironment(file, '/a')

    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual([{ path: '/a', openedAt: 100 }])
  })
})

describe('forgetEnvironment', () => {
  it('nimmt nur diesen Pfad aus der Liste', () => {
    rememberEnvironment(file, '/a')
    rememberEnvironment(file, '/b')

    forgetEnvironment(file, '/a')

    expect(listRecentEnvironments(file).map(({ path }) => path)).toEqual(['/b'])
  })

  it('lässt die Datei bei einem unbekannten Pfad unberührt', () => {
    writeFileSync(file, '[{"path":"/a","openedAt":1}, "fremd"]')

    expect(forgetEnvironment(file, '/gibt-es-nicht')).toBeUndefined()

    expect(readFileSync(file, 'utf8')).toBe('[{"path":"/a","openedAt":1}, "fremd"]')
  })

  it('gibt den entfernten Eintrag zurück, damit nur er sich zurückholen lässt', () => {
    writeFileSync(file, '[{"path":"/a","openedAt":7}]')

    expect(forgetEnvironment(file, '/a')).toEqual({ path: '/a', openedAt: 7 })
  })
})

describe('isRecentEnvironment', () => {
  it('kennt nur Pfade aus der Liste', () => {
    rememberEnvironment(file, '/a')

    expect(isRecentEnvironment(file, '/a')).toBe(true)
    expect(isRecentEnvironment(file, '/b')).toBe(false)
    expect(isRecentEnvironment(file, '\\\\server\\freigabe')).toBe(false)
  })
})

describe('restoreEnvironment (U19)', () => {
  it('stellt einen entfernten Eintrag mit seiner alten Zeit wieder her', () => {
    vi.useFakeTimers()
    vi.setSystemTime(100)
    rememberEnvironment(file, '/a')
    vi.setSystemTime(200)
    rememberEnvironment(file, '/b')
    forgetEnvironment(file, '/a')

    restoreEnvironment(file, { path: '/a', openedAt: 100 })

    expect(listRecentEnvironments(file)).toEqual([
      { path: '/b', name: 'b', openedAt: 200 },
      { path: '/a', name: 'a', openedAt: 100 }
    ])
  })

  it('führt einen Eintrag, der inzwischen wieder da ist, nur einmal', () => {
    vi.useFakeTimers()
    vi.setSystemTime(300)
    rememberEnvironment(file, '/a')

    restoreEnvironment(file, { path: '/a', openedAt: 100 })

    expect(listRecentEnvironments(file)).toEqual([{ path: '/a', name: 'a', openedAt: 300 }])
  })
})

describe('markMissing (U19)', () => {
  it('markiert nur Einträge, deren Ordner fehlt', () => {
    const list = [{ path: '/da', name: 'da', openedAt: 2 }, { path: '/weg', name: 'weg', openedAt: 1 }]

    expect(markMissing(list, (path) => path === '/da')).toEqual([
      { path: '/da', name: 'da', openedAt: 2 },
      { path: '/weg', name: 'weg', openedAt: 1, missing: true }
    ])
  })
})
