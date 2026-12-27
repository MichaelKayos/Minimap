/**
 * Die Proben `--version` und `--help` der Programmsuche laufen mit genau dem Aufruf, den die Vorschau zeigt
 * (cli-aufrufe/46, ADR 0045, Q26): `{{datum}}` in einem Zusatzargument ist derselbe Text, bei jedem Anbieter.
 */
import { afterEach, expect, it, vi } from 'vitest'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import { CLI_PROVIDERS, type ProgramProvider } from '@src/shared/cli-calls/providers'
import { previewCall } from '@src/shared/cli-calls/preview'
import { previewTemplate } from '@src/shared/cli-calls/template'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { processLanguage } from '@src/shared/i18n/current'
import { isoDay } from '@src/shared/template-variables/app'
import { programsOver } from '@tests/fakes/programs'

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }))
vi.mock('node:child_process', () => ({ execFile }))
afterEach(() => void vi.clearAllMocks())

type Print = NonNullable<ClaudeProcess['printClaude']>

const print = vi.fn<Print>(async () => ({ exitCode: 0, stderr: '' }))
const platform = {
  id: 'linux' as const,
  shellVariables: async () => ({}),
  locateClaude: async () => undefined,
  agentEnvironment: async () => ({ ...process.env }),
  printClaude: print
}

it.each(['claude', 'codex', 'antigravity'] as const)(
  '%s: Zusatzargument mit Vorlagenvariablen wie in der Vorschau',
  async (provider: ProgramProvider) => {
    execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: '' }))
    const overrides: PathOverrides = { extra: ['--tag', '{{datum}}-{{sprache}}-{{anbieter}}'] }
    const template = previewTemplate(undefined, { date: isoDay(new Date()), language: processLanguage() })
    const preview = previewCall(CLI_PROVIDERS[provider].program.probe, overrides, undefined, template)
    if ('reason' in preview) throw new Error(preview.reason)
    const shown = preview.args[preview.args.indexOf('--tag') + 1]
    expect(shown).toContain(isoDay(new Date()))
    const programs = agentPrograms(platform, () => '/home/nutzer')
    await programs.version(provider, '/opt/programm', overrides)
    await programs.help?.(provider, '/opt/programm', provider + '.probe', overrides)
    // Claude läuft über die Plattform, mit genau dieser Datei (cli-aufrufe/49); die übrigen direkt.
    const started: (readonly string[])[] =
      provider === 'claude' ? print.mock.calls.map(([args]) => args) : execFile.mock.calls.map(([, args]) => args)
    for (const [, options] of print.mock.calls) expect(options.program).toBe('/opt/programm')
    expect(started.map((args) => args[args.indexOf('--tag') + 1])).toEqual([shown, shown])
  }
)

it('agy --version und --help bekommen die gespeicherten Zusatzvariablen von antigravity.probe', async () => {
  execFile.mockImplementation((_file, _args, _options, done) => done(null, { stdout: '1.0.0' }))
  const { version, help } = agentPrograms({ ...platform, agentEnvironment: async () => ({ PATH: '/usr/bin' }) })
  const probe: PathOverrides = { env: [{ name: 'HTTPS_PROXY', value: 'http://proxy' }] }
  const stored = (path: string) => (path === 'antigravity.probe' ? probe : {})
  const programs = programsOver({ find: async () => ({ file: '/opt/agy' }), version, help }, stored)
  await programs.version('antigravity')
  await programs.help('antigravity.turn')
  const env = { PATH: '/usr/bin', HTTPS_PROXY: 'http://proxy' }
  expect(execFile.mock.calls.map(([file, args, options]) => [file, args, options.env])).toEqual([
    ['/opt/agy', ['--version'], env],
    ['/opt/agy', ['--help'], env]
  ])
})
