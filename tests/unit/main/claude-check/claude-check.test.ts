import { expect, it, vi } from 'vitest'
import { checkClaude } from '@src/main/claude-check/claude-check'
import { claudeCli } from '@src/main/adapters/claude-cli'

it('schreibt die Version von Claude Code einmal je erfolgreicher Prüfung ins Protokoll', async () => {
  const runClaude = vi.fn(async (args: readonly string[]) => ({
    exitCode: 0,
    stdout:
      args[0] === '--version' ? '2.1.341 (Claude Code)\n' : args[0] === 'agents' ? '[]' : 'Usage: claude attach [id]',
    stderr: ''
  }))
  const log = { info: vi.fn() }
  const platform = { findClaude: async () => ({ exitCode: 0, stdout: '', stderr: '' }), claudeInstallCommand: '' }
  expect(await checkClaude(platform, claudeCli({ runClaude }), log)).toEqual({ ok: true })
  expect(log.info).toHaveBeenCalledExactlyOnceWith('Claude Code', { version: '2.1.341' })
})
