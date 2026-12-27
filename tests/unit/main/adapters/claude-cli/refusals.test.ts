/**
 * Gründe des Startdiensts erreichen den Nutzer als Wort (cli-aufrufe/08, Review): `--bg` aus dem Dialog, der Start des
 * Autopiloten, und Befehle der Sessions nennen `flag-locked` & Co. als Art und Wort, statt wie ein
 * gescheiterter Prozess mit Exit-Code 1 zu enden. Gestartet wird nichts.
 */
import { describe, expect, it, vi } from 'vitest'
import { checkedAttachId, claudeCli } from '@src/main/adapters/claude-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { attachCall } from '@src/shared/claude/claude-cli'
import type { PathOverrides } from '@src/shared/cli-calls/types'

/** Je Weg ein Zusatz, den Minimap selbst setzt: `--version` bei den Befehlen der Sessions, sonst `--bg`. */
const stored = (path: string): PathOverrides => ({ extra: [path === 'claude.sessions' ? '--version' : '--bg'] })
const flagLocked = { kind: 'flag-locked', message: 'Flag gesperrt' }

describe('Gründe statt Exit-Code', () => {
  it('der Start mit --bg aus dem Dialog nennt den Grund', async () => {
    const runClaude = vi.fn()
    const cli = claudeCli(cliCallsOn({ runClaude }, stored))
    expect(await cli.startInBackground({ folder: '' }, '/w')).toEqual({ ok: false, failure: flagLocked })
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('der Start des Autopiloten nennt den Grund', async () => {
    const runClaude = vi.fn()
    const cli = claudeCli(cliCallsOn({ runClaude }, stored))
    const input = { folder: '', unattended: { autoHidden: false } }
    expect(await cli.startInBackground(input, '/w')).toEqual({ ok: false, failure: flagLocked })
  })

  it('stop und rm nennen den Grund', async () => {
    const runClaude = vi.fn()
    const cli = claudeCli(cliCallsOn({ runClaude }, stored))
    await expect(cli.stop(checkedAttachId('0b2bcfa8'))).rejects.toMatchObject({ failure: flagLocked })
    await expect(cli.listAgents()).rejects.toMatchObject({ failure: flagLocked })
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('attach nennt den Grund, bevor die PTY startet', async () => {
    const calls = cliCallsOn({ claudeTerminal: vi.fn() }, stored)
    expect(await calls.prepare('claude.terminal', attachCall(checkedAttachId('0b2bcfa8')))).toEqual({
      reason: 'flag-locked'
    })
  })
})
