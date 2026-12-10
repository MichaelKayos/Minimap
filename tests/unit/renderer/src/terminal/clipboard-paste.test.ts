import { describe, expect, it, vi } from 'vitest'
import { droppedInput, pasteStepOf, pathsAsText } from '../../../../../src/renderer/src/terminal/clipboard-paste'

describe('Kopierte Dateien im Terminal', () => {
  it('setzt Pfade mit Leerzeichen in Anführungszeichen und trennt mit Leerzeichen', () => {
    expect(pathsAsText(['D:\\Projects\\test\\a b.txt', 'C:\\Windows\\win.ini'])).toBe(
      '"D:\\Projects\\test\\a b.txt" C:\\Windows\\win.ini '
    )
  })
})

describe('Strg+V im Terminal (pasteStepOf)', () => {
  it('fügt Text unverändert ein', () => {
    expect(pasteStepOf({ kind: 'text', text: 'hallo' }, 'alt+v')).toEqual({ kind: 'insert', text: 'hallo' })
  })

  it('überlässt ein Bild Claude Code über die Tasten des Systems', () => {
    expect(pasteStepOf({ kind: 'image' }, 'alt+v')).toEqual({ kind: 'image', data: 'alt+v' })
  })

  it('weist ein Bild ohne Tasten mit dem Hinweis ab', () => {
    expect(pasteStepOf({ kind: 'image' }, undefined)).toEqual({ kind: 'notice' })
  })

  it('fügt kopierte Dateien als Pfade ein', () => {
    expect(pasteStepOf({ kind: 'files', paths: ['/a b', '/c'] }, undefined)).toEqual({
      kind: 'insert',
      text: '"/a b" /c '
    })
  })

  it('meldet, wenn nichts Passendes in der Zwischenablage liegt', () => {
    expect(pasteStepOf({ kind: 'nothing' }, 'alt+v')).toEqual({ kind: 'notice' })
  })
})

describe('Ablegen im Terminal (droppedInput)', () => {
  const textOf = (paths: string[]): string => paths.join(' ')

  it('nimmt die Erwähnung aus dem Baum mit einem Leerzeichen dahinter, ohne Dateien zu lesen', () => {
    const paths = vi.fn(() => ['/x'])
    expect(droppedInput('@a.md', textOf, paths)).toBe('@a.md ')
    expect(paths).not.toHaveBeenCalled()
  })

  it('setzt Dateien von außen als Pfade ein', () => {
    expect(droppedInput(undefined, textOf, () => ['/a', '/b'])).toBe('/a /b')
  })

  it('fügt nichts ein ohne Tasten oder ohne Daten des Zugs', () => {
    expect(droppedInput(undefined, undefined, () => ['/a'])).toBeUndefined()
    expect(droppedInput(undefined, textOf, undefined)).toBeUndefined()
  })

  it('fügt nichts ein, wenn der Text leer bleibt', () => {
    expect(
      droppedInput(
        undefined,
        () => '',
        () => []
      )
    ).toBeUndefined()
  })
})
