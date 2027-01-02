import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { shell } from '@src/shared/contract/shell'
import { cloudTerminal } from '@src/main/cli-calls'
import { startDirect } from '@src/main/ipc/routes/start-direct'
import type { ShellDependencies } from '@src/main/ipc/routes/shell'
import { createSessionOwnership } from '@src/main/providers'
import { fakePage } from '@tests/fakes/connection'
import { testPreparation } from '@tests/fakes/terminal-registry'
import { environment, files } from './shell-environment'

function commands(help = '  cloud   Aufgaben\n  --cloud [description]') {
  return cloudTerminal({
    programs: {
      locate: async (name) => ({ file: '/bin/' + name }),
      help: async () => help,
      chosen: () => undefined,
      version: async () => ({ reason: 'program-missing' })
    },
    platform: {
      id: 'linux',
      agentEnvironment: async () => ({ HOME: '/user', OPENAI_API_KEY: 'secret', ANTHROPIC_API_KEY: 'secret' })
    }
  })
}

const submit = { kind: 'codex-start', environment: 'env_a', branch: 'arbeit/neu' } as const
const input = { instanceId: 'codex', prompt: 'Eine Zeile\nnoch eine', cloud: submit }
const claude = { instanceId: 'claude', prompt: 'Prüfe das', cloud: { kind: 'claude-start' } } as const

function setup() {
  const prepareSession = vi.fn(testPreparation())
  const openShell = vi.fn((_page, _id, _size, options) => options.takeFolderUse().dispose())
  const allows = vi.fn(() => true)
  const accountStop = vi.fn((): string | undefined => undefined)
  const launch = vi.fn()
  const provider = { terminal: { strategy: 'direct', launch } }
  const dispose = vi.fn()
  const reserveWorktreeShell = vi.fn(async (): Promise<{ dispose: () => void } | undefined> => ({ dispose }))
  const claimWriter = vi.fn(async () => ({ value: { dispose: vi.fn() } }))
  const parts = {
    worktrees: { reserveWorktreeShell },
    files,
    registry: { environmentOf: () => environment },
    scopeOf: () => ({ alive: true }),
    terminals: { prepareSession, openShell, shellsOf: () => [] },
    direct: {
      providers: { resolve: () => provider },
      cloud: commands(),
      policy: { allows, accountStop },
      ownership: createSessionOwnership(),
      nativeSessions: { claimWriter }
    }
  } as unknown as ShellDependencies
  const start = (value: unknown) => startDirect(parts, fakePage(7), v.parse(shell.startAgent.input, value))
  return {
    start,
    prepareSession,
    openShell,
    allows,
    accountStop,
    launch,
    provider,
    reserveWorktreeShell,
    claimWriter,
    dispose
  }
}

it.each([
  [input, ['cloud', 'exec', '--env', 'env_a', '--branch', 'arbeit/neu', '--', input.prompt]],
  [claude, ['--cloud', claude.prompt]]
] as const)('öffnet nur den Cloud-Aufruf im kontrollierten Terminal (%o)', async (request, args) => {
  const { start, provider, launch, openShell } = setup()
  if (request.instanceId === 'claude') provider.terminal.strategy = 'background'
  expect(await start(request)).toMatchObject({ value: { shellId: expect.stringMatching(/^agent-cloud-/) } })
  expect(launch).not.toHaveBeenCalled()
  expect(openShell).toHaveBeenCalledTimes(1)
  expect(openShell.mock.calls[0]![3].command).toEqual({
    name: request.instanceId,
    file: '/bin/' + request.instanceId,
    args,
    env: { HOME: '/user' },
    startMarker: null
  })
})

it('beachtet die Kontowahl und prüft das Recht nach der Vorbereitung erneut', async () => {
  const { start, allows, accountStop, openShell } = setup()
  accountStop.mockReturnValueOnce('other')
  expect(await start(claude)).toEqual({ reason: 'permission-required' })
  allows.mockReturnValueOnce(true).mockReturnValueOnce(true).mockReturnValueOnce(false)
  expect(await start(input)).toEqual({ reason: 'permission-required' })
  expect(openShell).not.toHaveBeenCalled()
})

it('startet bei fehlender Cloud-Unterstützung kein lokales Gespräch', async () => {
  const launch = commands('help')
  expect(await launch(input.prompt, submit)).toEqual({ reason: 'program-incompatible' })
  expect(await launch(claude.prompt, claude.cloud)).toEqual({ reason: 'program-incompatible' })
})

it.each([
  { ...input, instanceId: 'claude' },
  { ...input, prompt: ' ' },
  { ...claude, prompt: '--help' },
  { ...claude, prompt: 'session_test' },
  { ...claude, prompt: 'https://claude.ai/code/session_test' },
  { ...input, cloud: { kind: 'codex-status', task: 'task_1' } }
])('verwirft widersprüchliche Eingaben vor dem Start (%o)', async (request) => {
  const { start, launch, openShell } = setup()
  expect(await start(request)).toEqual({ reason: 'unavailable' })
  expect(launch).not.toHaveBeenCalled()
  expect(openShell).not.toHaveBeenCalled()
})

it.each([
  { ...submit, branch: '--help' },
  { ...submit, environment: 'a b' },
  { ...submit, extra: true },
  { kind: 'codex-diff', task: '-V' },
  { kind: 'claude-attach', url: 'https://claude.ai@example.com/code/session_test' },
  { kind: 'claude-attach', url: 'https://claude.ai/code/session_test?x=1' }
])('weist ungültige Ziele am Fenstervertrag ab (%o)', (cloud) => {
  expect(v.is(shell.startAgent.input, { ...input, cloud })).toBe(false)
})

it.each(['codex-status', 'codex-diff'])('hält bei %s nur den Ordner bis zum Ende der CLI', async (kind) => {
  const { start, openShell, reserveWorktreeShell, claimWriter, dispose } = setup()
  const read = { instanceId: 'codex', prompt: '', cloud: { kind, task: 'task_42' } }
  expect(await start(read)).toHaveProperty('value')
  expect(reserveWorktreeShell).toHaveBeenCalledWith(environment.path)
  expect(openShell.mock.calls[0]![3].command.args).toEqual(['cloud', kind.slice(6), 'task_42'])
  expect(dispose).toHaveBeenCalledTimes(1)
  reserveWorktreeShell.mockResolvedValueOnce(undefined)
  expect(await start(read)).toEqual({ reason: 'unavailable' })
  expect(openShell).toHaveBeenCalledTimes(1)
  expect(claimWriter).not.toHaveBeenCalled()
})

it('gibt den Ordner auch bei einer nachträglichen Absage wieder frei', async () => {
  const { start, allows, dispose, openShell } = setup()
  allows.mockReturnValueOnce(true).mockReturnValueOnce(false)
  expect(await start({ instanceId: 'codex', prompt: '', cloud: { kind: 'codex-status', task: 'task_42' } })).toEqual({
    reason: 'permission-required'
  })
  expect(dispose).toHaveBeenCalledTimes(1)
  expect(openShell).not.toHaveBeenCalled()
})

it.each([
  input,
  claude,
  { instanceId: 'claude', prompt: '', cloud: { kind: 'claude-attach', url: 'session_1' } },
  { instanceId: 'codex', prompt: '', cloud: { kind: 'codex-status', task: 'task_1' } },
  { instanceId: 'codex', prompt: '', cloud: { kind: 'codex-diff', task: 'task_1' } }
])('öffnet bei verweigerter Session-Reservierung keine Cloud-Shell ($cloud.kind)', async (request) => {
  const { start, prepareSession, openShell } = setup()
  prepareSession.mockReturnValueOnce({ reason: 'storage' })
  expect(await start(request)).toEqual({ reason: 'unavailable' })
  expect(prepareSession).toHaveBeenCalledWith(expect.objectContaining({ direct: true, provider: request.instanceId }))
  expect(openShell).not.toHaveBeenCalled()
})
