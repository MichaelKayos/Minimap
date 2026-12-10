import { describe, expect, it } from 'vitest'
import table from '../../../fixtures/path-containment/path-containment.json'
import {
  containsPath,
  cwdMatches,
  folderKey,
  isRelativeInside,
  pathPlatformFor,
  sameFolder,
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

// Unter win32 nur gegen `path.win32`-Regeln ohne echtes Windows-Dateisystem geprüft (technik/113).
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
})

describe('folderKey', () => {
  it('unter Windows mit `/` und klein, sonst wie er ist', () => {
    expect(folderKey('C:\\Repo.worktrees\\A', 'win32')).toBe('c:/repo.worktrees/a')
    expect(folderKey('/Repo/A', 'posix')).toBe('/Repo/A')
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
