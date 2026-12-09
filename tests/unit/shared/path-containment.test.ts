import { describe, expect, it } from 'vitest'
import table from '../../../fixtures/path-containment/path-containment.json'
import { containsPath, cwdMatches, pathPlatformFor, type PathPlatform } from '../../../src/shared/path-containment'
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
    expect(['win32', 'darwin', 'linux', 'freebsd'].map(pathPlatformFor)).toEqual([
      'win32',
      'darwin',
      'posix',
      'posix'
    ])
  })
})
