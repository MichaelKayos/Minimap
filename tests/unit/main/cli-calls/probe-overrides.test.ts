/**
 * Proben nehmen ihre gespeicherten Abweichungen (cli-aufrufe/08, Vorschau = Start): `--version` der Programmsuche mit
 * `claude.probe` (auch `safe-mode`, Q29), `codex.probe` und `antigravity.probe`, die Proben von Codex und `agy`.
 */
import { describe, expect, it, vi } from 'vitest'
import { createGeminiCli, type GeminiCliDeps } from '@src/main/adapters/gemini-provider/cli'
import { codexCalls } from '@tests/fakes/codex-calls'
import { createCliCallStore, createProgramLookup } from '@src/main/cli-calls'
import { agyCalls } from '@tests/fakes/agy-calls'
import type { AgentPrograms } from '@src/main/ports/agent-cli'
import type { PathOverrides } from '@src/shared/cli-calls/types'

const ok = <T>(value: T) => ({ ok: true as const, value })

describe('Proben mit Abweichungen', () => {
  it('die Programmsuche gibt der Probe --version die Abweichungen ihres Wegs', async () => {
    const version = vi.fn(async () => 'codex-cli 0.180.0')
    const programs: AgentPrograms = {
      find: async () => undefined,
      version,
      help: async () => undefined,
      identity: async (file) => file + '#1'
    }
    const files = {
      cliCalls: { read: () => ok({ programs: { codex: '/opt/codex' } }), update: vi.fn(() => ({ ok: true }) as const) },
      legacyCodex: { read: () => undefined, clear: vi.fn() }
    }
    const probe: PathOverrides = { env: [{ name: 'HTTPS_PROXY', value: 'p' }] }
    const stored = (path: string) => (path === 'codex.probe' ? probe : {})
    const lookup = createProgramLookup({
      store: createCliCallStore(files.cliCalls, { info: vi.fn(), warn: vi.fn() }),
      legacyCodex: files.legacyCodex,
      programs,
      stored
    })
    await lookup.locate('codex')
    expect(version).toHaveBeenCalledWith('codex', '/opt/codex', probe)
  })

  it('Codex-Proben nehmen die Abweichungen von codex.probe', async () => {
    const stored = (path: string): PathOverrides => (path === 'codex.probe' ? { extra: ['--verbose'] } : {})
    const plan = await codexCalls({ stored }).prepare('codex.probe', { values: { version: 'present' } })
    expect('reason' in plan ? [] : plan.args).toContain('--verbose')
  })

  it('agy-Proben nehmen die Abweichungen von antigravity.probe', async () => {
    const run = vi.fn(async () => ({ ok: true as const, stdout: '1.0.0', stderr: '', exitCode: 0 }))
    const stored = (path: string): PathOverrides => (path === 'antigravity.probe' ? { extra: ['--quiet'] } : {})
    const cli = createGeminiCli(agyCalls({ stored, environment: { PATH: '/usr/bin' } }), { run })
    await cli.listModels()
    expect(run).toHaveBeenCalledWith('/opt/agy', expect.arrayContaining(['--quiet']), expect.anything())
  })

  it('Zusatzvariablen von antigravity.probe gelten bei Anmeldung und Modellen (cli-aufrufe/46)', async () => {
    const envs: Record<string, unknown> = {}
    const run: NonNullable<GeminiCliDeps['run']> = async (_binary, args, options) => {
      envs[args.at(-1)!] = options.env
      return { ok: true, stdout: 'Usage: agy --model', stderr: '', exitCode: 0 }
    }
    const probe: PathOverrides = { env: [{ name: 'HTTPS_PROXY', value: 'http://proxy' }] }
    const stored = (path: string): PathOverrides => (path === 'antigravity.probe' ? probe : {})
    const cli = createGeminiCli(agyCalls({ stored, environment: { PATH: '/usr/bin' } }), { run })
    await cli.authStatus()
    await cli.listModels()
    expect(Object.keys(envs)).toHaveLength(2)
    // Über der geerbten Umgebung, wie die Vorschau es zeigt.
    for (const env of Object.values(envs)) expect(env).toEqual({ PATH: '/usr/bin', HTTPS_PROXY: 'http://proxy' })
  })
})
