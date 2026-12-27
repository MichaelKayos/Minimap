/** Das Konto der Prüfung vor `minimap autopilot` (mehrere-konten/08): zwei Konten, nie ein anderes als das Standardkonto. */
import { parse } from 'valibot'
import { expect, it, vi } from 'vitest'
import { claudeAccounts } from '@src/main/adapters/claude-account'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { jsonProviderProfile } from '@src/main/adapters/app-data/provider-profile'
import { commandAccount, startNeed } from '@src/main/app/autopilot-account'
import type { AccountPlace, AgentCli } from '@src/main/ports/agent-cli'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { refusalFailure } from '@src/shared/cli-calls/refusal'
import { accountHash } from '@src/shared/accounts/account'
import { memoryAccountFolders } from '@tests/fakes/account-folders'
import { memoryAppData } from '@tests/fakes/app-data'
import { launchCliCalls } from '@tests/fakes/cli-calls'

const root = absolutePath('/repo')
const start = { path: 'claude.autopilot', cwd: '/repo', unattended: true } as const
const hash = parse(accountHash, 'a'.repeat(64))

function setup(settings: Record<string, unknown>, folders = ['/konten/arbeit', '/konten/doppelt']) {
  const { appData, files } = memoryAppData()
  files.set(APP_FILES.providerSettings, settings)
  files.set(APP_FILES.accounts, {
    version: 1,
    accounts: [
      { id: 'claude:arbeit', provider: 'claude', name: 'Arbeit', folder: '/konten/arbeit', accountId: hash },
      { id: 'claude:doppelt', provider: 'claude', name: 'Doppelt', folder: '/konten/doppelt', accountId: hash }
    ]
  })
  // Nur „Arbeit“ ist abgemeldet; das erste Konto wäre bereit.
  const run = vi.fn<NonNullable<AgentCli['run']>>(async ({ env }) => ({
    stdout: JSON.stringify(env['CLAUDE_CONFIG_DIR'] === '/konten/arbeit' ? { loggedIn: false } : {}),
    stderr: '',
    exitCode: 0
  }))
  const accounts = claudeAccounts()
  const calls = launchCliCalls({ spawn: vi.fn(), run })
  const dispose = vi.fn()
  const agent = (id: string) => ({ sessions: claudeCli(accounts.calls(calls, id)), dispose })
  const logged = {
    accounts,
    agentProvider: agent('claude'),
    accountAgent: ({ id }: AccountPlace) => agent(id)
  } as never
  const account = commandAccount(
    {
      accountFolders: memoryAccountFolders(folders).folders,
      platform: { id: 'linux', claudeDir: () => '/c' } as never
    },
    { accounts: storedFile(appData, APP_FILES.accounts), providers: jsonProviderProfile(appData, 'posix') },
    root,
    { info: vi.fn(), warn: vi.fn() } as never
  )
  const asked = () => run.mock.calls.map(([{ env }]) => env['CLAUDE_CONFIG_DIR'])
  return { account, asked, dispose, check: () => account.check(logged, start) }
}

it('fragt das Standardkonto des Ordners in dessen Ordner, sonst das für alle Ordner', async () => {
  const own = setup({ account: 'claude', [`account:${root}`]: 'claude:arbeit' })
  expect(await own.check()).toMatchObject({ kind: 'signed-out' })
  expect(own.account.folder).toBe('/konten/arbeit')
  expect(own.asked()).toEqual(['/konten/arbeit'])
  expect(own.dispose).toHaveBeenCalledOnce()
  const every = setup({ account: 'claude:arbeit' })
  expect(await every.check()).toMatchObject({ kind: 'signed-out' })
  const none = setup({})
  expect(await none.check()).toBeUndefined()
  expect(none.account.folder).toBeUndefined()
  expect(none.asked()).toEqual([undefined])
})

it.each([
  ['entfernt oder unbekannt', { account: 'claude:weg' }, undefined, 'account-missing'],
  ['nicht lesbar', { defaults: { fremd: true } }, undefined, 'account-missing'],
  ['im Projekt aus', { account: 'claude:arbeit', [`accounts:${root}`]: ['claude'] }, undefined, 'account-off'],
  ['im Projekt darüber aus', { account: 'claude:arbeit', 'accounts:/': ['claude'] }, undefined, 'account-off'],
  ['doppelt', { account: 'claude:doppelt' }, undefined, 'account-duplicate'],
  ['nicht erreichbar', { account: 'claude:arbeit' }, [], 'account-unreachable']
])('weicht nicht aus, wenn das Standardkonto %s ist', async (_name, settings, folders, kind) => {
  const { check, asked } = setup(settings, folders)
  expect(await check()).toMatchObject({ kind })
  expect(asked()).not.toContain(undefined)
})

it('fragt vor einem Start des Wächters genau das Standardkonto des Ordners, ein anderer Anbieter prüft selbst', async () => {
  const checkStart = vi.fn(async () => refusalFailure('account-unreachable'))
  const need = startNeed({ accountOf: () => 'claude:arbeit' as never, cli: { checkStart } })
  expect(await need(root, DEFAULT_AUTOPILOT)).toBe('account-unreachable')
  expect(checkStart).toHaveBeenCalledExactlyOnceWith({ ...start, account: 'claude:arbeit' })
  expect(await need(root, { ...DEFAULT_AUTOPILOT, provider: 'gemini' })).toBeUndefined()
  expect(checkStart).toHaveBeenCalledOnce()
  const accountStop = vi.fn(() => 'account-off' as const)
  const off = startNeed({ accountOf: () => 'claude:arbeit' as never, cli: { checkStart, accountStop } })
  expect(await off(root, DEFAULT_AUTOPILOT)).toBe('account-off')
  expect(accountStop).toHaveBeenCalledWith(root, 'claude:arbeit')
  expect(checkStart).toHaveBeenCalledOnce()
  expect(await startNeed({ accountOf: () => undefined, cli: {} })(root, DEFAULT_AUTOPILOT)).toBe('account-missing')
})
