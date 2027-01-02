/** Der Startdienst (cli-aufrufe/02, 03): setzt zusammen und startet über den Port je Art; ein Grund startet nichts. */
import { expect, it, vi } from 'vitest'
import { createCliCalls } from '@src/main/cli-calls'
import type { AgentCli } from '@src/main/ports/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { cliCallsOn, pipeOnly, terminalCommand } from '@tests/fakes/cli-calls'

const options = { cwd: '/repo', deadline: Date.now() + 1000, signal: new AbortController().signal }
const request = {
  values: { tools: { value: 'Read' }, 'permission-mode': { value: 'default' }, 'session-id': { value: 's' } },
  input: { kind: 'stream-json', value: 'zeile\n' }
} as const

it('startet den zusammengesetzten Aufruf über den Port, mit Zusatzvariablen und der Eingabe auf stdin', async () => {
  const spawn = vi.fn<AgentCli['spawn']>(async (_plan, _options, stdout) => {
    stdout('ausgabe')
    return { exitCode: 0, stderr: '' }
  })
  const stdout = vi.fn()
  const overrides = { env: [{ name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' }] }
  const result = await createCliCalls(pipeOnly(spawn), () => overrides).start('claude.chat', request, options, stdout)
  expect(result).toEqual({ exitCode: 0, stderr: '' })
  expect(stdout).toHaveBeenCalledWith('ausgabe')
  const [plan, given] = spawn.mock.calls[0]!
  expect(plan).toMatchObject({ path: 'claude.chat', stdin: 'zeile\n', env: { HTTPS_PROXY: 'http://127.0.0.1:3128' } })
  expect(plan.args).toEqual(expect.arrayContaining(['--session-id', 's']))
  expect(given).toBe(options)
})

it('gibt den Grund der Zusammensetzung zurück und startet dann nichts', async () => {
  const spawn = vi.fn<AgentCli['spawn']>()
  const calls = createCliCalls(pipeOnly(spawn))
  const locked = createCliCalls(pipeOnly(spawn), () => ({ env: [{ name: 'MINIMAP_AGENT_TOKEN', value: 'mma_x' }] }))
  expect(await locked.start('claude.chat', request, options, () => {})).toEqual({ reason: 'flag-locked' })
  expect(await calls.start('codex.chat', request, options, () => {})).toEqual({ reason: 'path-unsupported' })
  expect(spawn).not.toHaveBeenCalled()
})

it('startet je Art über den passenden Weg des Ports: Pipes, einmal ausgeführt oder als Befehl für die PTY', async () => {
  const printClaude = vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async () => ({ exitCode: 0, stderr: '' }))
  const runClaude = vi.fn<ClaudeProcess['runClaude']>(async () => ({ stdout: '2.1.350', stderr: '', exitCode: 0 }))
  const claudeTerminal = vi.fn<ClaudeProcess['claudeTerminal']>((args) => ({
    file: 'claude',
    args: [...args],
    env: { PATH: '/bin' },
    startMarker: null
  }))
  const calls = cliCallsOn({ printClaude, runClaude, claudeTerminal })
  const version = { values: { version: 'present' } } as const
  const attach = { values: { attach: { value: ['0b2bcfa8'] } }, input: { kind: 'argument', value: '' } } as const

  // Proben (`run` mit der Allowlist) laufen über `claude -p`, die Befehle der Sessions einmal mit der ganzen Umgebung.
  expect(await calls.start('claude.probe', version, options, () => {})).toEqual({ exitCode: 0, stderr: '' })
  expect(printClaude).toHaveBeenLastCalledWith(
    ['--setting-sources', '', '--version'],
    { ...options, stdin: '' },
    expect.any(Function)
  )
  expect(await calls.run('claude.sessions', version)).toEqual({ stdout: '2.1.350', stderr: '', exitCode: 0 })
  expect(runClaude).toHaveBeenLastCalledWith(['--version'])
  const env = { MINIMAP_WORKTREE: 'wt' }
  await calls.run(
    'claude.background',
    { values: {}, input: { kind: 'argument', value: '' }, env },
    { cwd: '/w', timing: 'bg' }
  )
  expect(runClaude).toHaveBeenLastCalledWith(['--bg'], { cwd: '/w', timing: 'bg', env })
  expect(await terminalCommand(calls, attach)).toEqual({
    file: 'claude',
    args: ['attach', '0b2bcfa8'],
    env: { PATH: '/bin' },
    startMarker: null
  })

  // Ein Weg startet nur in seiner Art.
  const refused = { reason: 'path-unsupported' }
  expect(await calls.start('claude.terminal', attach, options, () => {})).toEqual(refused)
  expect(await calls.start('claude.sessions', version, options, () => {})).toEqual(refused)
  expect(await calls.run('claude.probe', version)).toEqual(refused)
  const sessions = await calls.prepare('claude.sessions', version)
  expect('reason' in sessions ? sessions : calls.terminal(sessions)).toEqual(refused)
  expect(printClaude).toHaveBeenCalledTimes(1)
  expect(runClaude).toHaveBeenCalledTimes(2)
  expect(claudeTerminal).toHaveBeenCalledTimes(1)
})

it('füllt gespeicherte Zusatzargumente und Zusatzvariablen mit dem Kontext des Starts, für Start, Lauf und PTY (cli-aufrufe/35)', async () => {
  const runClaude = vi.fn<ClaudeProcess['runClaude']>(async () => ({ stdout: '', stderr: '', exitCode: 0 }))
  const claudeTerminal = vi.fn<ClaudeProcess['claudeTerminal']>((args) => ({
    file: 'claude',
    args: [...args],
    env: {},
    startMarker: null
  }))
  const stored = {
    extra: ['--add-dir', '{{umgebung}}/docs'],
    env: [{ name: 'ORT', value: '{{projekt}} {{ticket-titel}}' }]
  }
  const calls = cliCallsOn({ runClaude, claudeTerminal }, () => stored)
  const template = {
    environment: { name: 'minimap', path: '/projekte/minimap' },
    date: '2026-12-22',
    language: 'de' as const
  }
  const started = { values: {}, input: { kind: 'argument', value: '' }, template, help: '--add-dir' } as const
  await calls.run('claude.background', started, { cwd: '/w' })
  expect(runClaude.mock.calls[0]![0]).toEqual(expect.arrayContaining(['--add-dir', '/projekte/minimap/docs']))
  expect(runClaude.mock.calls[0]![1]).toMatchObject({ env: { ORT: 'minimap {{ticket-titel}}' } })
  const command = await terminalCommand(calls, started)
  expect('args' in command && command.args).toEqual(expect.arrayContaining(['--add-dir', '/projekte/minimap/docs']))
})

it('der Start über Pipes nimmt die Abweichung des Terminalprofils (Q44), die eigene der Profile nicht', async () => {
  const runClaude = vi.fn<ClaudeProcess['runClaude']>(async () => ({ stdout: '', stderr: '', exitCode: 0 }))
  const dontAsk = { profiles: { workspace: { 'permission-mode': { value: 'dontAsk' } } } }
  const stored: Record<string, object> = {
    'claude.terminal': dontAsk,
    'claude.background': { profiles: { workspace: { 'permission-mode': { value: 'auto' } } } }
  }
  const calls = cliCallsOn({ runClaude }, (path) => stored[path] ?? {})
  const started = { values: {}, input: { kind: 'argument', value: '' }, profile: { id: 'workspace' } } as const
  await calls.run('claude.background', started, { cwd: '/w' })
  expect(runClaude.mock.calls[0]![0]).toEqual(['--bg', '--permission-mode=dontAsk'])
  expect(calls.profile('claude.background', { id: 'workspace' })).toEqual({ 'permission-mode': { value: 'dontAsk' } })
  expect(calls.profile('claude.terminal', { id: 'workspace' })).toEqual({ 'permission-mode': { value: 'dontAsk' } })
})

it('startet nach entzogener Freigabe am Ende der Vorbereitung keinen Prozess', async () => {
  const spawn = vi.fn<AgentCli['spawn']>()
  const mayStart = vi.fn(async () => false)
  const calls = createCliCalls(pipeOnly(spawn))
  const result = await calls.start('claude.chat', request, { ...options, mayStart }, () => {})
  expect(mayStart).toHaveBeenCalledOnce()
  expect(result).toEqual({ reason: 'canceled' })
  expect(spawn).not.toHaveBeenCalled()
})
