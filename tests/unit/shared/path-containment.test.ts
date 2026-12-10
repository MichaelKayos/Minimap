import { describe, expect, it } from 'vitest'
import table from '../../../fixtures/path-containment/path-containment.json'
import {
  containsPath,
  cwdMatches,
  entryInside,
  pathPlatformFor,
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
