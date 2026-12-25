import { expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { routeAccounts } from '@src/main/ipc/routes/accounts'
import { APP_FILES } from '@src/main/ports/app-data'
import { createStateSource } from '@src/main/page/state-source'
import { createAccounts } from '@src/main/providers'
import type { AccountView } from '@src/shared/accounts/account'
import { accounts as contract } from '@src/shared/contract/accounts'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryAccountFolders } from '@tests/fakes/account-folders'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const hash = 'f'.repeat(64)

it('listet, trägt ein, benennt um und entfernt; jede Änderung geht als ganze Liste ohne Kennung an alle Seiten', async () => {
  const changes = createStateSource<[AccountView[]]>()
  const register = createAccounts({
    store: storedFile(memoryAppData().appData, APP_FILES.accounts),
    folders: memoryAccountFolders(['/k/arbeit']).folders,
    firstFolder: () => '/k/.claude',
    platform: 'posix',
    running: async () => 0,
    hasTarget: () => true,
    changed: changes.emit,
    log: { info: vi.fn(), warn: vi.fn() }
  })
  const check = vi.fn(async () => {})
  const accounts = { ...register, onChanged: changes.on, check, loginOptions: vi.fn(), login: vi.fn() }
  const chooseFolder = vi.fn(async (): Promise<string | null> => '/heim/.claude-x')
  const page = fakePage(1)
  const other = fakePage(2)
  const harness = routeHarness((router) =>
    routeAccounts(router, accounts, { pages: () => [page, other] }, { chooseFolder }, {} as never)
  )
  accounts.setAccountId('claude', hash)
  await harness.call(contract.check, { id: accounts.list()[0]!.id }, page)
  expect(check).toHaveBeenCalledExactlyOnceWith('claude')
  expect(await harness.call(contract.chooseFolder, undefined, page)).toEqual({ folder: '~/.claude-x' })
  expect(chooseFolder).toHaveBeenCalledExactlyOnceWith(page, { hidden: true })
  chooseFolder.mockResolvedValueOnce(null)
  expect(await harness.call(contract.chooseFolder, undefined, page)).toEqual({ reason: 'cancelled' })
  const input = { provider: 'claude', name: 'Arbeit', folder: '/k/arbeit', create: false } as const
  const added = await harness.call(contract.add, input, page)
  if ('reason' in added) throw new Error(added.reason)
  const { id } = added.account
  const listed = await harness.call(contract.list, undefined, page)
  expect(listed.map(({ name }) => name)).toEqual(['Claude', 'Arbeit'])
  expect(JSON.stringify(listed)).not.toContain(hash)
  expect(vi.mocked(other.send)).toHaveBeenLastCalledWith('accounts.changed', listed)
  expect(await harness.call(contract.rename, { id, name: 'Claude' }, page)).toEqual({ reason: 'duplicate-name' })
  expect(await harness.call(contract.rename, { id, name: 'Firma' }, page)).toMatchObject({ account: { name: 'Firma' } })
  expect(await harness.call(contract.remove, { id }, page)).toEqual({ removed: true })
  expect(await harness.call(contract.list, undefined, page)).toHaveLength(1)
})
