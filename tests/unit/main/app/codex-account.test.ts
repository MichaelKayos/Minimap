/** Das eine Konto von Codex im Zusammenbau der Konten (mehrere-konten/11): Liste, An- und Abmelden, laufende Sessions. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { claudeAccounts } from '@src/main/adapters/claude-account'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { composeAccounts } from '@src/main/app/account-parts'
import { APP_FILES } from '@src/main/ports/app-data'
import type { TerminalCommand } from '@src/main/ports/agent-provider'
import type { ProjectStop } from '@src/shared/cli-calls/types'
import type { AccountLimit } from '@src/shared/provider-quota'
import type { Session } from '@src/shared/session'
import type { InstanceId } from '@src/shared/sessions/provider-target'
import { memoryAccountFolders } from '@tests/fakes/account-folders'
import { memoryAppData } from '@tests/fakes/app-data'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { programsOver } from '@tests/fakes/programs'

const cli = vi.hoisted(() => ({ signedIn: false }))
vi.mock('node:child_process', async (original) => ({
  ...(await original<object>()),
  execFile: (_file: string, _args: string[], _options: object, done: (error: Error | null, output?: object) => void) =>
    cli.signedIn
      ? done(null, { stdout: '', stderr: 'API key configured - sk-geheim***\n' })
      : done(Object.assign(new Error('Command failed'), { code: 1, stderr: 'Not logged in\n' }))
}))
beforeEach(() => void (cli.signedIn = false))

const HELP = 'Commands:\n  login   Manage login\n  logout  Remove credentials\n\nOptions:\n  -h, --help\n'

function setup() {
  const data = memoryAppData()
  const chats: Session[] = []
  const shells: { agent?: string; ended: boolean }[] = []
  const readable = { chats: true }
  const forget = vi.fn()
  const limitOf = vi.fn((_id: string): AccountLimit | undefined => undefined)
  const accountStop = vi.fn((_root: string, _id: string): ProjectStop | undefined => undefined)
  const { accounts, unattendedAccount } = composeAccounts(
    {
      platform: { id: 'linux', claudeDir: () => '/home/a/.claude' } as never,
      accountFolders: memoryAccountFolders([]).folders,
      claudeCalls: cliCallsOn(
        {},
        undefined,
        programsOver({
          find: async (provider) => (provider === 'codex' ? { file: '/bin/codex' } : undefined),
          help: async () => HELP
        })
      ),
      accounts: claudeAccounts(),
      log: { info: vi.fn(), warn: vi.fn() },
      providers: {
        targets: () => [{ instanceId: 'codex', kind: 'native' }] as never,
        accounts: { sync: vi.fn(), agentOf: () => undefined },
        quota: { forget, limitOf, onRead: vi.fn() }
      },
      policy: { accountStop },
      preferences: { defaultAccount: () => undefined }
    },
    { accounts: storedFile(data.appData, APP_FILES.accounts) },
    () => ({
      registry: { environmentPages: () => [{ page: {}, environment: { path: '/repo' } }] as never },
      sessions: { environmentSessions: async () => [] },
      nativeSessions: {
        overview: {
          list: () => ({ revision: 1, sessions: chats, ...(!readable.chats && { unavailable: true as const }) }),
          active: () => [],
          loginChanged() {}
        }
      },
      terminals: { shellsOf: () => shells as never },
      turnsOf: () => 0
    })
  )
  const run = vi.fn(async (_command: TerminalCommand) => true)
  const login = (action: 'sign-in' | 'sign-out') => accounts.login({ id: 'codex', action }, { wanted: () => true, run })
  const codex = () => accounts.list().at(-1)
  return { accounts, unattendedAccount, accountStop, limitOf, chats, shells, readable, forget, run, login, codex, data }
}

describe('Codex in der Kontenliste', () => {
  it('hält einen Lauf der Inbox an Projekt und Limit an, nicht am Register der Konten von Claude (agent-inbox/17)', async () => {
    const { unattendedAccount, accountStop, limitOf } = setup()
    const codex = 'codex' as InstanceId
    expect(await unattendedAccount.hold(codex, '/repo')).toBeUndefined()
    accountStop.mockReturnValueOnce('account-off')
    expect(await unattendedAccount.hold(codex, '/repo')).toEqual({ reason: 'account-off' })
    expect(accountStop).toHaveBeenLastCalledWith('/repo', 'codex', undefined)
    limitOf.mockReturnValue({ until: 5 } as AccountLimit)
    expect(await unattendedAccount.hold(codex, '/repo')).toEqual({ reason: 'rate-limited', open: false })
    expect(limitOf).toHaveBeenLastCalledWith('codex')
  })

  it('steht nach den Konten von Claude, ohne E-Mail, Kennung oder Schlüssel, und nie in accounts.json', async () => {
    const { accounts, codex, data } = setup()
    expect(accounts.list().map(({ id }) => id)).toEqual(['claude', 'codex'])
    cli.signedIn = true
    await accounts.check('codex')
    expect(codex()).toEqual({
      id: 'codex',
      provider: 'codex',
      name: 'Codex',
      // Unter Windows verbindet `join` mit `\\`; das nachgebaute System ist Linux.
      folder: process.platform === 'win32' ? expect.stringContaining('.codex') : '~/.codex',
      first: true,
      fixed: true,
      startable: true,
      state: { kind: 'signed-in' }
    })
    await accounts.add({ provider: 'claude', name: 'X', folder: '/home/a/.claude-x', create: true })
    expect(accounts.list().map(({ provider }) => provider)).toEqual(['claude', 'claude', 'codex'])
    expect(JSON.stringify([...data.files])).not.toContain('codex')
  })

  it('lässt sich nicht umbenennen oder entfernen', async () => {
    const { accounts } = setup()
    expect(accounts.rename('codex', 'Anders')).toEqual({ reason: 'unknown-account' })
    expect(await accounts.remove('codex')).toEqual({ reason: 'unknown-account' })
  })

  it('meldet über den Befehl der CLI an, liest danach den Zustand und verwirft die alten Fenster', async () => {
    const { login, run, forget } = setup()
    run.mockImplementationOnce(async () => (cli.signedIn = true))
    expect(await login('sign-in')).toEqual({ done: true, state: { kind: 'signed-in' } })
    expect(run.mock.lastCall?.[0]).toMatchObject({ file: '/bin/codex', args: ['login'] })
    expect(forget).toHaveBeenCalledExactlyOnceWith('codex')
  })
})

describe('Codex abmelden', () => {
  const chat = { id: 'a', providerId: 'codex', location: 'app' } as unknown as Session

  it('lehnt ab, solange ein Terminal läuft; der Chat hat seine eigene Anmeldung und zählt nicht (D18)', async () => {
    const { login, run, chats, shells } = setup()
    chats.push(chat)
    shells.push({ agent: 'codex', ended: false }, { agent: 'codex', ended: true }, { ended: false })
    expect(await login('sign-out')).toEqual({ reason: 'sessions-running', running: 1 })
    expect(run).not.toHaveBeenCalled()
    shells.length = 0
    expect(await login('sign-out')).toEqual({ done: true, state: { kind: 'signed-out' } })
    expect(run.mock.lastCall?.[0]).toMatchObject({ args: ['logout'] })
  })

  it('fragt nicht nach dem Verlauf der Chats, auch wenn er nicht lesbar ist', async () => {
    const { login, readable } = setup()
    readable.chats = false
    expect(await login('sign-out')).toMatchObject({ done: true })
  })
})
