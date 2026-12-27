// Pfade vom Modell als Eintrag im Arbeitsordner (G4), auch unter den Regeln von Windows.
import { describe, expect, it } from 'vitest'
import { entryOf, pathRulesOf, targetEntry } from '@src/main/local-agent/paths'
import { absolutePath } from '@src/shared/brands'

describe('entryOf (ollama-integration/05, G4)', () => {
  it('nimmt unter Windows einen absoluten Pfad im Arbeitsordner ohne Groß und klein', () => {
    const folder = absolutePath('C:\\Arbeit\\Projekt')
    expect(entryOf(folder, 'c:\\arbeit\\projekt\\src\\A.ts', false, 'win32')).toBe('src/A.ts')
    expect(entryOf(folder, 'C:/ARBEIT/Projekt/README.md', false, 'win32')).toBe('README.md')
    expect(entryOf(folder, 'c:\\arbeit\\projekt', true, 'win32')).toBe('')
    expect(entryOf(folder, 'src\\a.ts', false, 'win32')).toBe('src/a.ts')
  })

  it('weist unter Windows Pfade außerhalb weiter ab, auch über `..`', () => {
    const folder = absolutePath('C:\\Arbeit\\Projekt')
    for (const path of ['c:\\arbeit\\anders\\a.ts', 'C:\\Arbeit\\Projekt\\..\\a.ts', 'D:\\Arbeit\\Projekt\\a.ts']) {
      expect(entryOf(folder, path, false, 'win32')).toEqual({ reason: 'outside' })
    }
  })

  it.each(['win32', 'posix'] as const)('löst Punkte auf, bevor es urteilt (%s)', (platform) => {
    const folder = absolutePath(platform === 'win32' ? 'C:\\Arbeit\\Projekt' : '/Arbeit/Projekt')
    const at = (path: string) => entryOf(folder, path, false, platform)
    expect(at('src/../plan.md')).toBe('plan.md')
    expect(at('./src/./a.ts')).toBe('src/a.ts')
    expect(at('../Projekt/a.ts')).toBe('a.ts')
    expect(at('src/../../a.ts')).toEqual({ reason: 'outside' })
    expect(at('src/..')).toEqual({ reason: 'not-a-file' })
    expect(at('a\0b')).toEqual({ reason: 'invalid-input' })
  })

  it('hält einen Namen, den nur Windows nicht kennt, nie für einen Pfad außerhalb', () => {
    for (const path of ['src/*.ts', 'notiz:heute.md', 'a?.md']) {
      expect(entryOf(absolutePath('/Arbeit'), path, false, 'posix')).toBe(path)
      expect(entryOf(absolutePath('C:\\Arbeit'), path, false, 'win32')).toEqual({ reason: 'invalid-input' })
    }
    expect(entryOf(absolutePath('/Arbeit'), 'a:b.md', false, 'posix')).toBe('a:b.md')
    // Unter Windows zählt `a:b.md` vom Laufwerk A.
    expect(entryOf(absolutePath('C:\\Arbeit'), 'a:b.md', false, 'win32')).toEqual({ reason: 'outside' })
  })

  it('nimmt einen absoluten Pfad auch in der Schreibung des Auftrags', () => {
    const real = absolutePath('/Daten/projekt')
    expect(entryOf(real, '/Link/projekt/a.ts', false, 'posix', absolutePath('/Link/projekt'))).toBe('a.ts')
    expect(entryOf(real, '/Link/anders/a.ts', false, 'posix', absolutePath('/Link/projekt'))).toEqual({
      reason: 'outside'
    })
  })

  it('erkennt die Regeln an der Form des Arbeitsordners', () => {
    expect(pathRulesOf('C:\\Arbeit')).toBe('win32')
    expect(pathRulesOf('d:/arbeit')).toBe('win32')
    expect(pathRulesOf('\\\\server\\share\\arbeit')).toBe('win32')
    expect(pathRulesOf('/Users/arbeit')).toBe('posix')
    // Ohne Angabe gilt die Form des Arbeitsordners.
    expect(entryOf(absolutePath('C:\\Arbeit'), 'c:\\arbeit\\a.ts', false)).toBe('a.ts')
    expect(entryOf(absolutePath('/Arbeit'), '/arbeit/a.ts', false)).toEqual({ reason: 'outside' })
  })

  it('vergleicht unter Linux und macOS die Schreibung genau', () => {
    const folder = absolutePath('/Arbeit/projekt')
    expect(entryOf(folder, '/Arbeit/projekt/a.ts', false, 'posix')).toBe('a.ts')
    expect(entryOf(folder, '/arbeit/projekt/a.ts', false, 'posix')).toEqual({ reason: 'outside' })
    expect(entryOf(folder, '/arbeit/projekt/a.ts', false, 'darwin')).toEqual({ reason: 'outside' })
  })

  // `realpath` gibt unter macOS die Schreibung der Platte (oft NFD), der Arbeitsordner kann NFC sein (`containsPath`).
  it('findet das Ziel eines Verweises im Arbeitsordner auch, wenn es NFD und der Ordner NFC ist', () => {
    const nfc = '/Users/a/caf\u00e9'
    const nfd = '/Users/a/cafe\u0301'
    expect(targetEntry(nfc, `${nfd}/src/tief`)).toBe('src/tief')
    expect(targetEntry(nfd, `${nfc}/src`)).toBe('src')
    expect(targetEntry(nfc, nfd)).toBe('')
    // Der Eintrag bleibt in der Schreibung des Ziels, damit ripgrep ihn auch unter Linux findet.
    expect(targetEntry(nfc, `${nfd}/s\u0301`)).toBe('s\u0301')
    expect(targetEntry(nfc, '/Users/a/cafe/src')).toBeUndefined()
    expect(targetEntry('C:\\Arbeit', 'c:\\arbeit\\Src\\Tief')).toBe('Src/Tief')
  })
})
