import { describe, expect, it } from 'vitest'
import { compareVersions } from '@src/shared/util/semver'

describe('compareVersions: Reihenfolge nach SemVer 2.0.0', () => {
  it.each([
    ['0.1.0-beta.7', '0.1.0'],
    ['0.2.0-beta.2', '0.2.0-beta.10'],
    ['0.9.0', '0.10.0'],
    ['0.99.99', '1.0.0'],
    // Die Folge aus der Spezifikation, §11.
    ['1.0.0-alpha', '1.0.0-alpha.1'],
    ['1.0.0-alpha.1', '1.0.0-alpha.beta'],
    ['1.0.0-alpha.beta', '1.0.0-beta'],
    ['1.0.0-beta.11', '1.0.0-rc.1'],
    ['1.0.0-rc.1', '1.0.0'],
    // Größer als eine sichere Ganzzahl.
    ['1.0.9007199254740992', '1.0.9007199254740993']
  ])('%s steht vor %s', (first, second) => {
    expect(compareVersions(first, second)).toBeLessThan(0)
    expect(compareVersions(second, first)).toBeGreaterThan(0)
  })

  it('hält gleiche Versionen für gleich', () => {
    expect(compareVersions('0.2.0-beta.1', '0.2.0-beta.1')).toBe(0)
  })
})
