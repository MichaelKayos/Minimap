import { describe, expect, it, vi } from 'vitest'
import { claudeVersionOf } from '@src/main/menu/about'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'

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

describe('„Über Minimap“ fragt über den Startdienst (cli-aufrufe/03)', () => {
  it('startet `claude --version` als Befehl der Sessions; ein Grund des Startdiensts nennt keine Version', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(async () => result('2.1.350 (Claude Code)'))
    const version = await cliCallsOn({ runClaude }).run('claude.sessions', { values: { version: 'present' } })
    expect(claudeVersionOf(version)).toBe('2.1.350')
    expect(runClaude).toHaveBeenCalledExactlyOnceWith(['--version'])
    expect(claudeVersionOf({ reason: 'path-unsupported' })).toBeNull()
  })
})
