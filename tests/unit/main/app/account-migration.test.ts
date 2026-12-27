/**
 * Das Update auf das Kontenregister (mehrere-konten/02, D2 und D3) mit App-Daten von davor: Bindungen, Vorgaben und
 * Ordnerregeln nennen die Instanz `claude`; sie bleiben unverändert, auch nachdem ein weiteres Konto dazukam.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { nodeAccountFolders } from '@src/main/adapters/node-files/account-folders'
import { claudeAccounts } from '@src/main/adapters/claude-account'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { composeAccounts } from '@src/main/app/account-parts'
import { createProviderPolicy } from '@src/main/providers'
import { absolutePath } from '@src/shared/brands'
import { targets } from '@src/shared/provider-settings'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const before = {
  'provider-settings.json': {
    version: 1,
    defaults: { primary: targets.claudeChat, remember: true, direct: false, disabled: [] },
    ['folder:' + root]: targets.background,
    ['last:' + root]: targets.claudeChat
  },
  'provider-policy.json': { version: 1, [root]: { trusted: true, instances: ['claude'] } },
  'direct-aliases.json': { version: 1, [sid('alt')]: { instanceId: 'claude', conversation: sid('gespraech') } }
}

it('macht aus dem bisherigen Ordner das eine Konto „claude“ und lässt Bindungen, Vorgaben und Regeln stehen', async ({
  onTestFinished
}) => {
  const base = mkdtempSync(join(tmpdir(), 'minimap-update-'))
  onTestFinished(() => rmSync(base, { recursive: true, force: true }))
  const claudeDir = join(base, '.claude')
  mkdirSync(claudeDir)
  mkdirSync(join(base, '.claude-arbeit'))
  const contents = () => Object.keys(before).map((name) => readFileSync(join(base, name), 'utf8'))
  for (const [name, value] of Object.entries(before)) writeFileSync(join(base, name), JSON.stringify(value))
  const old = contents()

  const profile = jsonProfile(
    createAppData((name) => join(base, name)),
    { error: vi.fn() },
    'posix'
  )
  const { accounts } = composeAccounts(
    {
      platform: { id: process.platform, claudeDir: () => claudeDir } as never,
      accountFolders: nodeAccountFolders,
      claudeCalls: cliCallsOn({}),
      accounts: claudeAccounts(),
      policy: { accountStop: () => undefined },
      preferences: { defaultAccount: () => undefined },
      log: { info: vi.fn(), warn: vi.fn() },
      providers: {
        targets: () => [targets.background, targets.claudeChat],
        accounts: { sync: vi.fn(), agentOf: () => undefined },
        quota: { forget: vi.fn(), limitOf: () => undefined, onRead: vi.fn() }
      }
    },
    profile,
    () => ({}) as never
  )
  const policy = createProviderPolicy(profile.providers.rules, 'posix', 'claude')
  function unchanged() {
    const bound = profile.bindings.load()
    if ('reason' in bound) throw new Error(bound.reason)
    expect(bound.value).toEqual([[sid('alt'), { instanceId: 'claude', conversation: sid('gespraech') }]])
    for (const [, { instanceId }] of bound.value)
      expect(accounts.accessOf(instanceId)).toEqual({ folder: claudeDir, inherited: true })
    expect(profile.providers.load(root, () => targets.chat)).toMatchObject({
      primary: targets.claudeChat,
      folder: targets.background,
      last: targets.claudeChat
    })
    expect(policy.allows(root, targets.background)).toBe(true)
    expect(contents()).toEqual(old)
  }

  // Danach steht nur noch das eine Konto von Codex, das nicht im Register liegt (mehrere-konten/11).
  expect(accounts.list().slice(0, -1)).toEqual([
    { id: 'claude', provider: 'claude', name: 'Claude', folder: claudeDir, first: true, startable: true }
  ])
  unchanged()

  const added = await accounts.add({
    provider: 'claude',
    name: 'Arbeit',
    folder: join(base, '.claude-arbeit'),
    create: false
  })
  if ('reason' in added) throw new Error(added.reason)
  unchanged()
  // Eine Ordnerregel für `claude` nennt den Anbieter und gilt auch für ein weiteres Konto (D21).
  expect(policy.allows(root, { instanceId: added.account.id, kind: 'terminal' })).toBe(true)
})
