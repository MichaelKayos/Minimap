/**
 * Die Regeln des Verteilers (architecture/137) mit den Pfaden von Windows und POSIX, unabhängig vom System des Laufs:
 * Unter Windows trennt `\`, und Namen gelten ohne Groß- und Kleinschreibung.
 */
import { posix, win32 } from 'node:path'
import { describe, expect, it } from 'vitest'
import { partsUnder, pathKey, placeUnder, routeTouched } from '@src/main/environment/watch-hub-rules'

describe('Verteiler-Regeln unter Windows', () => {
  it('ein Ordner unter der Wurzel hat seinen Weg in Teilen, auch mit / oder anderer Schreibung', () => {
    expect(partsUnder('C:\\env', 'C:\\env\\src\\a.ts', win32)).toEqual(['src', 'a.ts'])
    expect(partsUnder('C:\\env', 'c:/env/.minimap', win32)).toEqual(['.minimap'])
    expect(partsUnder('C:\\Env', 'C:\\env', win32)).toEqual([])
  })

  it('außerhalb, auf einem anderen Laufwerk oder neben der Wurzel liegt nichts darunter', () => {
    expect(partsUnder('C:\\env', 'C:\\environment\\a', win32)).toBeUndefined()
    expect(partsUnder('C:\\env', 'D:\\env\\a', win32)).toBeUndefined()
    expect(partsUnder('C:\\env\\src', 'C:\\env', win32)).toBeUndefined()
  })

  it('derselbe Ort hat denselben Schlüssel, unabhängig von Schreibung und Trenner', () => {
    expect(pathKey('C:\\Env\\Src', win32)).toBe(pathKey('c:/env/src/', win32))
    expect(pathKey('C:\\env', win32)).not.toBe(pathKey('C:\\env\\src', win32))
  })

  it('ein Verbraucher unter der Wurzel hängt dort, mit seinem Weg', () => {
    expect(placeUnder('C:\\env', 'C:\\env\\.scratch', { depth: 2 }, win32)).toEqual({
      prefix: ['.scratch'],
      rule: { depth: 2 }
    })
    expect(placeUnder('C:\\env', 'C:\\other', { depth: 0 }, win32)).toBeUndefined()
  })

  it('eine Meldung erreicht den Verbraucher mit seinem Pfad, auch bei anderer Schreibung', () => {
    const placed = { prefix: ['src'], rule: { depth: 0 } } as const
    const target = { hubRoot: 'C:\\env', root: 'C:\\env\\src', placed }

    expect(routeTouched(target, 'C:\\env\\SRC\\a.ts', win32)).toEqual([{ kind: 'touched', path: 'C:\\env\\src\\a.ts' }])
    expect(routeTouched(target, 'C:\\env\\src', win32)).toEqual([
      { kind: 'touched', path: 'C:\\env\\src' },
      { kind: 'rescan' }
    ])
    expect(routeTouched(target, 'C:\\env', win32)).toEqual([{ kind: 'rescan' }])
    expect(routeTouched(target, 'C:\\env\\docs\\a.md', win32)).toEqual([])
  })
})

describe('Verteiler-Regeln unter POSIX', () => {
  it('Namen unterscheiden Groß- und Kleinschreibung', () => {
    const target = { hubRoot: '/env', root: '/env/src', placed: { prefix: ['src'], rule: { depth: 0 } } } as const

    expect(routeTouched(target, '/env/SRC/a.ts', posix)).toEqual([])
    expect(routeTouched(target, '/env/src/a.ts', posix)).toEqual([{ kind: 'touched', path: '/env/src/a.ts' }])
    expect(pathKey('/Env', posix)).not.toBe(pathKey('/env', posix))
  })
})
