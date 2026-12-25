/**
 * Der Startdienst von Claude, wie `compose` ihn aus den Teilen der Plattform baut und an Routen und Menü gibt
 * (cli-aufrufe/45): Der Terminalstart sieht die Abweichungen aus `userData/cli-calls.json` und prüft Zusatzargumente
 * gegen `claude --help`, bevor die PTY startet. Das Menü des Zusammenbaus hält hier denselben Dienst fest, den auch
 * die Routen bekommen.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createUnixPlatform, type DirectRun, type LoginShell } from '@src/main/adapters/platform/unix'
import { autopilotCommand } from '@src/main/app/autopilot-cli'
import { compose } from '@src/main/app/compose'
import type { MenuParts } from '@src/main/menu/menu'
import type { AgentPrograms, CliCalls } from '@src/main/ports/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { HostPlatform } from '@src/main/ports/host-platform'
import type { Disposable } from '@src/main/ports/disposable'
import { terminalCall } from '@src/shared/claude/claude-cli'
import { runInStartTerminal } from '@src/main/terminal/start-terminal'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { fakeShell, parts, run, settle, useComposeFolder } from './compose-fakes'

useComposeFolder()
const apps: Disposable[] = []
afterEach(() => apps.splice(0).forEach((app) => app.dispose()))

const HELP = 'Usage: claude [options]\n  --add-dir <dirs>\n'
type Paths = Readonly<Record<string, object>>

const saved = (paths: Paths, programs: Readonly<Record<string, string>> = {}) =>
  writeFileSync(join(run.folder, 'cli-calls.json'), JSON.stringify({ version: 1, programs, paths }))

/** `compose` mit einer Plattform, die ihre Starts festhält; `calls` ist der Dienst, den Routen und Menü bekommen. */
function composed(given: Partial<HostPlatform> = {}, agentPrograms?: AgentPrograms) {
  const printClaude = vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async (args, _options, stdout) => {
    if (args.includes('--help')) stdout(HELP)
    if (args.includes('--version')) stdout('2.1.400 (Claude Code)')
    return { exitCode: 0, stderr: '' }
  })
  const claudeTerminal = vi.fn((args: readonly string[]) => ({
    file: 'claude',
    args: [...args],
    env: {},
    startMarker: null
  }))
  let calls: CliCalls | undefined
  const app = {
    ...parts('linux', { printClaude, claudeTerminal, ...given }),
    ...(agentPrograms && { agentPrograms: () => agentPrograms })
  }
  const running = compose(
    {
      ...app,
      menu: (menu: MenuParts) => {
        calls = menu.claudeCalls as CliCalls
        return { dispose: () => {}, run: () => {}, recording: () => false }
      }
    },
    fakeShell().shell
  )
  apps.push(running)
  return { app, printClaude, claudeTerminal, calls: () => calls! }
}

/** Ein Start im Terminal über den Dienst des Zusammenbaus; die PTY endet sofort. */
function start(calls: CliCalls) {
  const call = terminalCall({ folder: '' })
  if ('reason' in call) throw new Error(call.reason)
  const { port } = fakePtyPort()
  const spawn = vi.spyOn(port, 'spawn')
  const terminals = {
    openStartTerminal: vi.fn((_owner, _id, _size, open) => {
      const entry = open({ cols: 80, rows: 24 }, () => {})
      entry.ended({ exitCode: 0 })
      return entry.pty
    }),
    stopStartTerminal: vi.fn()
  }
  const log = { info: vi.fn() }
  const screen = { size: { cols: 80, rows: 24 } }
  const result = runInStartTerminal(calls, call, run.folder, screen, fakePage(1), 1, port, log, terminals as never)
  return { result, spawn }
}
const helps = (print: { mock: { calls: unknown[][] } }) =>
  print.mock.calls.map(([args]) => args as string[]).filter((args) => args.includes('--help'))

it('ein unbekanntes Zusatzargument des Terminals ist vor dem Start flag-unknown, nach einmal --help', async () => {
  saved({ 'claude.terminal': { extra: ['--erfunden'] }, 'claude.probe': { entries: { 'safe-mode': 'present' } } })
  const { calls, printClaude } = composed()
  await vi.waitFor(() => expect(calls()).toBeDefined())
  const { result, spawn } = start(calls())
  expect(await result).toMatchObject({ exitCode: 1, failure: { kind: 'flag-unknown' } })
  expect(spawn).not.toHaveBeenCalled()
  // Die Hilfe fragt die Probe mit ihren Abweichungen (Q29).
  expect(helps(printClaude)).toEqual([['--safe-mode', '--setting-sources', '', '--help']])
})

it('ohne Zusatzargumente startet das Terminal ohne --help', async () => {
  const { calls, printClaude } = composed()
  await vi.waitFor(() => expect(calls()).toBeDefined())
  const { result, spawn } = start(calls())
  await result
  expect(spawn).toHaveBeenCalledOnce()
  expect(helps(printClaude)).toEqual([])
})

describe('Das gewählte Programm (cli-aufrufe/48)', () => {
  const CHOSEN = '/opt/claude/claude'
  const AUTO = '/usr/bin/claude'

  /** Eine Unix-Plattform mit Login-Shell und Start als Ersatz; `started` sind die gestarteten Programme. */
  function unix() {
    const shell = vi.fn<LoginShell>(async () => ({
      stdout: `claude: command\n\0${AUTO}\n\0PATH=/usr/bin\0`,
      stderr: '',
      exitCode: 0
    }))
    const direct = vi.fn<DirectRun>(async () => ({ stdout: '[]', stderr: '', exitCode: 0 }))
    const flavor = { id: 'linux', shell: 'bash', resolveScript: 'suche', fallbackLocale: 'C.UTF-8' } as const
    const platform = createUnixPlatform(
      { ...flavor, managedSettingsDir: '/etc', desktopSessionsDirs: () => [], defaultProfileDirs: vi.fn() },
      shell,
      direct
    )
    const given: Partial<HostPlatform> = {
      runClaude: platform.runClaude,
      locateClaude: platform.locateClaude,
      gitSupport: { check: async () => ({ state: 'ready' }) } as never
    }
    return { shell, given, started: () => direct.mock.calls.map(([file]) => file) }
  }
  /** Die Programmsuche über dieser Plattform; der gewählte Pfad nennt `version`. */
  const search = (platform: Partial<HostPlatform>, version = '2.1.400 (Claude Code)'): AgentPrograms => ({
    find: async (provider) => (provider === 'claude' ? platform.locateClaude?.() : undefined),
    version: async (_provider, file) => (file === CHOSEN ? version : undefined),
    help: async () => undefined,
    identity: async (file) => file
  })
  const list = { values: { agents: 'present', json: 'present' } } as const

  it('ein Start vor der ersten Prüfung der App nimmt den gewählten Pfad', async () => {
    saved({}, { claude: CHOSEN })
    const { given, started } = unix()
    const { calls } = composed(given, search(given))
    await vi.waitFor(() => expect(calls()).toBeDefined())
    await calls().run('claude.sessions', list)
    expect(started()[0]).toBe(CHOSEN)
  })

  it('die Autopilot-Prüfung prüft den gewählten Pfad; danach startet Claude weiter mit ihm', async () => {
    saved({}, { claude: CHOSEN })
    const { given, started } = unix()
    const { calls, app } = composed(given, search(given))
    await settle()
    const lines: string[] = []
    await autopilotCommand(app, fakeShell().shell, [run.folder, '--check', '--json'], (line) => lines.push(line))
    // Git und Claude bestehen; die nicht lesbare Anmeldung des Ersatzes hält nichts auf (mehrere-konten/04, D14).
    expect(lines.map((line) => JSON.parse(line))).toEqual([{ version: 1, event: 'trust' }])
    await calls().run('claude.sessions', list)
    expect(started().at(-1)).toBe(CHOSEN)
  })

  it('besteht der gewählte Pfad die Prüfung nicht, meldet die Autopilot-Prüfung Claude', async () => {
    saved({}, { claude: CHOSEN })
    const { given } = unix()
    const { app } = composed(given, search(given, 'v22.1.0'))
    const lines: string[] = []
    await autopilotCommand(app, fakeShell().shell, [run.folder, '--check', '--json'], (line) => lines.push(line))
    expect(lines.map((line) => JSON.parse(line))).toEqual([{ version: 1, event: 'claude' }])
  })
})
