import { describe, expect, it } from 'vitest'
import table from '../../../fixtures/path-containment/path-containment.json'
import { containsPath, cwdMatches, pathPlatformFor, type PathPlatform } from '../../../src/shared/path-containment'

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
