import { describe, expect, it } from 'vitest'
import { claudeVersionOf } from '../../../../src/main/menu/about'

const result = (stdout: string, exitCode = 0) => ({ stdout, stderr: '', exitCode })

describe('claudeVersionOf', () => {
  it('liest die Version aus der Ausgabe', () => {
    expect(claudeVersionOf(result('2.1.4 (Claude Code)\n'))).toBe('2.1.4')
    expect(claudeVersionOf(result('2.2.0-beta.3 (Claude Code)'))).toBe('2.2.0-beta.3')
  })

  it('nennt keine Version, wenn claude fehlt oder nichts Lesbares sagt', () => {
    expect(claudeVersionOf(result('2.1.4', 1))).toBeNull()
    expect(claudeVersionOf(result('command not found'))).toBeNull()
  })
})
