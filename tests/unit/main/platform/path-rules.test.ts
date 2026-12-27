import { describe, expect, it } from 'vitest'
import { pathRulesFor } from '@src/main/platform/path-rules'

describe('Pfadregeln je System, unabhängig vom Rechner (testing/64)', () => {
  it('nimmt unter Windows `\\` und Laufwerke', () => {
    const rules = pathRulesFor('win32')
    expect(rules.join('C:\\repo', 'sub/a.md')).toBe('C:\\repo\\sub\\a.md')
    expect(rules.dirname('C:\\repo\\a.md')).toBe('C:\\repo')
    expect(rules.resolve('C:\\repo', '..\\b')).toBe('C:\\b')
  })

  it.each(['posix', 'darwin'] as const)('nimmt unter %s `/`', (platform) => {
    const rules = pathRulesFor(platform)
    expect(rules.join('/repo', 'sub/a.md')).toBe('/repo/sub/a.md')
    expect(rules.dirname('/repo/a.md')).toBe('/repo')
    expect(rules.resolve('/repo', '../b')).toBe('/b')
    expect(rules.join('/repo', 'a\\b')).toBe('/repo/a\\b')
  })
})
