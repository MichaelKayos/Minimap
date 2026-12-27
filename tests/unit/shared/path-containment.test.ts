import { describe, expect, it } from 'vitest'
import table from '../../../fixtures/path-containment/path-containment.json'
import {
  containsPath,
  cwdMatches,
  entryInside,
  folderKey,
  isRelativeInside,
  pathPlatformFor,
  sameFolder,
  samePath,
  type PathPlatform
} from '../../../src/shared/path-containment'
import { entryNamesAllowed } from '../../../src/shared/workflow/paths'

describe('containsPath', () => {
  it.each(table.containsPath)('$platform: $note', ({ platform, root, candidate, expected }) => {
    expect(containsPath(root, candidate, platform as PathPlatform)).toBe(expected)
  })
})

describe('cwdMatches', () => {
  it.each(table.cwdMatches)('$platform: $note', ({ platform, environment, cwd, expected }) => {
    expect(cwdMatches(environment, cwd, platform as PathPlatform)).toBe(expected)
  })
})

// Unter win32 nur gegen `path.win32`-Regeln ohne echtes Windows-Dateisystem geprüft (architecture/56).
describe('entryNamesAllowed', () => {
  it.each(table.entryNamesAllowed)('$platform: $note', ({ platform, entry, expected }) => {
    expect(entryNamesAllowed(entry, platform as PathPlatform)).toBe(expected)
  })
})

describe('pathPlatformFor', () => {
  it('kennt Windows und macOS, alles andere vergleicht wie Linux', () => {
    expect(['win32', 'darwin', 'linux', 'freebsd'].map(pathPlatformFor)).toEqual(['win32', 'darwin', 'posix', 'posix'])
  })
})

describe('sameFolder', () => {
  it('derselbe Ordner in beide Richtungen, ein Unterordner nicht', () => {
    expect(sameFolder('C:\\repo.worktrees\\a', 'c:/repo.worktrees/a', 'win32')).toBe(true)
    expect(sameFolder('/repo', '/repo/sub', 'posix')).toBe(false)
    expect(sameFolder('/repo/sub', '/repo', 'posix')).toBe(false)
  })

  it('Schreibung: unter Linux exakt, unter macOS und Windows nachsichtig (testing/64)', () => {
    expect(sameFolder('/Repo', '/repo', 'posix')).toBe(false)
    expect(sameFolder('/Repo', '/repo', 'darwin')).toBe(true)
    expect(sameFolder('C:\\Repo', 'c:\\repo', 'win32')).toBe(true)
  })
})

describe('samePath', () => {
  it('derselbe Pfad nach den strengen Regeln von containsPath, ein Ordner darüber oder darunter nicht', () => {
    expect(samePath('/repo/a', '/repo/a/', 'posix')).toBe(true)
    expect(samePath('C:\\Repo\\a', 'c:/repo/a', 'win32')).toBe(true)
    expect(samePath('/repo', '/repo/a', 'posix')).toBe(false)
    expect(samePath('/repo/a', '/repo', 'posix')).toBe(false)
    expect(samePath('/Repo', '/repo', 'darwin')).toBe(false)
    expect(samePath('relativ', 'relativ', 'posix')).toBe(false)
  })
})

describe('folderKey', () => {
  it('unter Windows mit `/` und klein, sonst wie er ist', () => {
    expect(folderKey('C:\\Repo.worktrees\\A', 'win32')).toBe('c:/repo.worktrees/a')
    expect(folderKey('/Repo/A', 'posix')).toBe('/Repo/A')
    expect(folderKey('/Users/a/Repo', 'darwin')).toBe('/Users/a/Repo')
  })
})

describe('isRelativeInside', () => {
  it.each([
    ['.scratch/a/issues/01-x.md', true],
    ['.scratch\\a\\issues\\01-x.md', true],
    ['../draußen.md', false],
    ['a/./b', false],
    ['/abs', false],
    ['C:\\abs', false],
    ['c:rel', false],
    ['', false]
  ])('%s', (path, expected) => {
    expect(isRelativeInside(path)).toBe(expected)
  })
})

describe('entryInside', () => {
  it('gibt den Eintrag relativ zur Wurzel, mit / und in der Schreibweise des Pfads', () => {
    expect(entryInside('C:\\Projekt', 'c:/projekt/Src\\Foo.ts', 'win32')).toBe('Src/Foo.ts')
    expect(entryInside('/home/a/projekt', '/home/a/projekt/src/./x/../foo.ts', 'posix')).toBe('src/foo.ts')
    expect(entryInside('\\\\server\\share\\p', '\\\\SERVER\\Share\\p\\Neu.md', 'win32')).toBe('Neu.md')
    expect(entryInside('C:\\Projekt', '\\\\?\\c:\\projekt\\Src\\..\\Lib\\A.ts', 'win32')).toBe('Lib/A.ts')
  })

  it('gibt für die Wurzel selbst einen leeren Eintrag', () => {
    expect(entryInside('/projekt', '/projekt/', 'posix')).toBe('')
  })

  it('kennt keinen Eintrag außerhalb der Wurzel, auch nicht über ..', () => {
    expect(entryInside('/projekt', '/projekt/../anderes/foo.ts', 'posix')).toBeUndefined()
    expect(entryInside('/projekt', '/projekt-2/foo.ts', 'posix')).toBeUndefined()
    expect(entryInside('C:\\projekt', 'D:\\projekt\\foo.ts', 'win32')).toBeUndefined()
    expect(entryInside('/projekt', 'src/foo.ts', 'posix')).toBeUndefined()
  })
})
