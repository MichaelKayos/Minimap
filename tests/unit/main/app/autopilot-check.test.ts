import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { claudeAccounts } from '@src/main/adapters/claude-account'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { claudeProvider } from '@src/main/adapters/claude-provider'
import { checkStart, inspectStart } from '@src/main/app/autopilot-check'
import type { CommandAccount } from '@src/main/app/autopilot-account'
import { reachable } from '@src/main/git/autopilot-sync'
import { eventLine } from '@src/main/app/autopilot-report'
import { trust, trustedProject } from '@src/main/app/autopilot-project'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { noPrograms } from '@tests/fakes/programs'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { listing } from '../git/worktree-watch-fakes'
import { parts, run, useComposeFolder } from './compose-fakes'
useComposeFolder()

it.each(['git', 'claude', 'auth', 'trust', 'offline', 'locked'] as const)(
  'lehnt den Start bei %s ab',
  async (problem) => {
    const passes = async () => true
    const checks = { git: passes, claude: passes, auth: passes, trust: passes, offline: passes, locked: passes }
    checks[problem] = async () => false
    expect(await checkStart(checks)).toBe(problem)
    expect(await checkStart({ ...checks, [problem]: passes })).toBeUndefined()
  }
)
it('berücksichtigt nur bestätigtes Vertrauen für den eigenen Ordner', () => {
  const settings = { projects: { '/a': { hasTrustDialogAccepted: true }, '/b': { hasTrustDialogAccepted: 'true' } } }
  expect(trustedProject(settings, ['/a'], 'posix')).toBe(true)
  expect(trustedProject(settings, ['/b'], 'posix')).toBe(false)
  expect(trustedProject(null, ['/a'], 'posix')).toBe(false)
})

it('prüft das Vertrauen des Hauptordners im konfigurierten Profil', async () => {
  const app = parts()
  const project = {
    ...app,
    gitCli: fakeGitCli({ listWorktrees: listing([]) }),
    platform: {
      ...app.platform,
      shellVariables: async <Name extends string>(names: readonly Name[]) => {
        const values: Partial<Record<Name, string>> = {}
        for (const name of names) if (name === 'CLAUDE_CONFIG_DIR') values[name] = run.folder
        return values
      }
    }
  }
  const file = join(run.folder, '.claude.json')
  writeFileSync(file, JSON.stringify({ projects: { '/repo': { hasTrustDialogAccepted: true } } }))
  expect(await trust(project, '/worktree')).toBe(true)
  // Ein weiteres Konto hat sein eigenes Vertrauen (mehrere-konten/08); das des ersten zählt dort nicht.
  const work = join(run.folder, 'arbeit')
  mkdirSync(work)
  writeFileSync(join(work, '.claude.json'), '{}')
  expect(await trust(project, '/worktree', work)).toBe(false)
  writeFileSync(join(work, '.claude.json'), JSON.stringify({ projects: { '/repo': { hasTrustDialogAccepted: true } } }))
  writeFileSync(file, '{}')
  expect(await trust(project, '/worktree', work)).toBe(true)
  expect(await trust(project, '/worktree')).toBe(false)
})
it.each([
  ['API-Zugang', { loggedIn: true, authMethod: 'api_key' }, true],
  ['nicht lesbar', {}, true],
  ['abgemeldet', { loggedIn: false }, false]
])('prüft die Anmeldung wie der Start selbst: %s (mehrere-konten/04)', async (_name, status, starts) => {
  const app = parts()
  const runClaude = async () => ({ stdout: JSON.stringify(status), stderr: '', exitCode: 0 })
  const calls = claudeAccounts().calls(cliCallsOn({ runClaude }), 'claude')
  const agentProvider = claudeProvider(calls, claudeCli(calls), {} as never)
  const log = { info: vi.fn(), warn: vi.fn() } as never
  const programs = { ...noPrograms, locate: async () => ({ file: 'claude' }) }
  const ready = {
    ...app,
    platform: { ...app.platform, gitSupport: { check: async () => ({ state: 'ready' }) } },
    logged: () => ({ agentProvider })
  } as never
  const account = {
    folder: undefined,
    check: async (...[logged, start]: Parameters<CommandAccount['check']>) =>
      logged.agentProvider.sessions.checkStart?.(start)
  }
  const problem = await inspectStart(ready, '/repo', run.folder, log, { programs, stored: () => ({}) }, account)
  expect(problem?.event === 'auth').toBe(!starts)
})
it('nennt neben der Anmeldung den Grund des Kontos selbst (mehrere-konten/08)', async () => {
  const app = parts()
  const ready = {
    ...app,
    platform: { ...app.platform, gitSupport: { check: async () => ({ state: 'ready' }) } },
    logged: () => ({})
  } as never
  const programs = { ...noPrograms, locate: async () => ({ file: 'claude' }) }
  const inspect = (kind: 'signed-out' | 'account-missing') =>
    inspectStart(
      ready,
      '/repo',
      run.folder,
      {} as never,
      { programs, stored: () => ({}) },
      {
        folder: undefined,
        check: async () => ({ kind, message: '' })
      }
    )
  expect(await inspect('signed-out')).toEqual({ event: 'auth' })
  const problem = await inspect('account-missing')
  expect(problem).toEqual({ event: 'auth', account: 'account-missing' })
  expect(eventLine(problem!, false)).toBe('Konto fehlt')
  expect(eventLine({ event: 'auth' }, false)).toBe('nicht angemeldet')
})
it('prüft nur ein konfiguriertes Remote und meldet den fehlenden Upstream', async () => {
  const upstream = gitOutput('*\0refs/heads/main\0origin\0refs/heads/main')
  expect(await reachable(fakeGitCli({ upstream: gitOutput('') }), '/repo')).toBe(true)
  expect(await reachable(fakeGitCli({ upstream, checkUpstream: gitOutput('ok') }), '/repo')).toBe(true)
  expect(await reachable(fakeGitCli({ upstream, checkUpstream: { reason: 'timeout' } }), '/repo')).toBe(false)
})
