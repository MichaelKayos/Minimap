/**
 * Proben nehmen ihre gespeicherten Abweichungen (cli-aufrufe/08, Vorschau = Start): `--version` der Programmsuche mit
 * `claude.probe` (auch `safe-mode`, Q29), `codex.probe` und `antigravity.probe`, die Proben von Codex und `agy`.
 */
import { describe, expect, it, vi } from 'vitest'
import { createGeminiCli } from '@src/main/adapters/gemini-provider/cli'
import { codexProbe } from '@src/main/adapters/codex/call'
import { createProgramLookup } from '@src/main/cli-calls'
import type { AgentPrograms } from '@src/main/ports/agent-cli'
import type { PathOverrides } from '@src/shared/cli-calls/types'

const ok = <T>(value: T) => ({ ok: true as const, value })

describe('Proben mit Abweichungen', () => {
  it('die Programmsuche gibt der Probe --version die Abweichungen ihres Wegs', async () => {
    const version = vi.fn(async () => 'codex-cli 0.180.0')
    const programs: AgentPrograms = {
      find: async (_provider, chosen) => (chosen ? { file: chosen } : undefined),
      version,
      identity: async (file) => file + '#1'
    }
    const files = {
      cliCalls: { read: () => ok({ programs: { codex: '/opt/codex' } }), update: vi.fn() },
      legacyCodex: { read: () => undefined, clear: vi.fn() }
    }
    const probe: PathOverrides = { env: [{ name: 'HTTPS_PROXY', value: 'p' }] }
    const stored = (path: string) => (path === 'codex.probe' ? probe : {})
    const lookup = createProgramLookup({
      files: files as never,
      programs,
      log: { info: vi.fn(), warn: vi.fn() },
      stored
    })
    await lookup.locate('codex')
    expect(version).toHaveBeenCalledWith('codex', '/opt/codex', probe)
  })

  it('Codex-Proben nehmen die Abweichungen von codex.probe', () => {
    const plan = codexProbe({ version: 'present' }, undefined, { extra: ['--verbose'] })
    expect('reason' in plan ? [] : plan.args).toContain('--verbose')
  })

  it('agy-Proben nehmen die Abweichungen von antigravity.probe', async () => {
    const run = vi.fn(async () => ({ ok: true as const, stdout: '1.0.0', stderr: '', exitCode: 0 }))
    const stored = (path: string): PathOverrides => (path === 'antigravity.probe' ? { extra: ['--quiet'] } : {})
    const cli = createGeminiCli({ findBinary: async () => '/opt/agy', run, stored })
    await cli.version()
    expect(run).toHaveBeenCalledWith('/opt/agy', expect.arrayContaining(['--quiet']), expect.anything())
  })
})
