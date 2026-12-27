import { expect, it, vi } from 'vitest'
import { checkClaude } from '@src/main/claude-check/claude-check'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'

it('schreibt die Version von Claude Code einmal je erfolgreicher Prüfung ins Protokoll', async () => {
  const runClaude = vi.fn(async (args: readonly string[]) => ({
    exitCode: 0,
    stdout:
      args[0] === '--version' ? '2.1.341 (Claude Code)\n' : args[0] === 'agents' ? '[]' : 'Usage: claude attach [id]',
    stderr: ''
  }))
  const log = { info: vi.fn() }
  const platform = { locate: async () => ({ file: '/bin/claude' }), claudeInstallCommand: '' }
  expect(await checkClaude(platform, claudeCli(cliCallsOn({ runClaude })), log)).toEqual({ ok: true })
  expect(log.info).toHaveBeenCalledExactlyOnceWith('Claude Code', { version: '2.1.341' })
})

it('meldet ein fehlendes oder unpassendes Programm aus der Programmsuche mit seinem Grund (cli-aufrufe/07)', async () => {
  const runClaude = vi.fn()
  const cli = claudeCli(cliCallsOn({ runClaude }))
  for (const reason of ['program-missing', 'program-incompatible'] as const) {
    const platform = { locate: async () => ({ reason }), claudeInstallCommand: 'install' }
    expect(await checkClaude(platform, cli)).toMatchObject({
      ok: false,
      fix: { kind: 'install', command: 'install' },
      details: reason
    })
  }
  expect(runClaude).not.toHaveBeenCalled()
})
