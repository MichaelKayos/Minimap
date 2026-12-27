import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { accountRow, FURTHER, twoAccounts } from '../accounts.testutil'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

async function followed(list = twoAccounts) {
  api.answer(contract.accounts.list, () => list)
  const accounts = useAccountsStore()
  accounts.follow()
  await flushPromises()
  return accounts
}

describe('Kontoname einer Session (mehrere-konten/14, Q7)', () => {
  it('nennt bei mehreren Konten jedes, auch das erste, je Terminal und Chat', async () => {
    const { nameOf } = await followed()
    expect(nameOf({})).toBe('Privat')
    expect(nameOf({ kind: 'native', providerId: 'claude' })).toBe('Privat')
    expect(nameOf({ account: FURTHER })).toBe('Arbeit')
    expect(nameOf({ kind: 'native', providerId: FURTHER })).toBe('Arbeit')
  })

  it('nennt nichts bei einem einzigen Konto, einem anderen Anbieter und einem nicht eingetragenen Konto', async () => {
    const accounts = await followed()
    expect(accounts.nameOf({ kind: 'native', providerId: 'codex' })).toBeUndefined()
    expect(accounts.nameOf({ account: 'claude:fehlt' })).toBeUndefined()
    api.emit('accounts.changed', [accountRow('claude', 'Privat')])
    expect(accounts.nameOf({})).toBeUndefined()
  })

  it('folgt Umbenennen und Entfernen ohne Neustart; der Filter behält das umbenannte und lässt das entfernte los', async () => {
    const accounts = await followed()
    const filters = useSessionFilters()
    filters.selection.account = FURTHER
    expect([filters.accepts({ account: FURTHER }), filters.accepts({})]).toEqual([true, false])
    api.emit('accounts.changed', [accountRow('claude', 'Privat'), accountRow(FURTHER, 'Kunde')])
    await flushPromises()
    expect(accounts.nameOf({ account: FURTHER })).toBe('Kunde')
    expect(filters.selection.account).toBe(FURTHER)
    api.emit('accounts.changed', [accountRow('claude', 'Privat')])
    await flushPromises()
    expect(filters.selection.account).toBe(0)
    expect(filters.accepts({})).toBe(true)
  })
})
