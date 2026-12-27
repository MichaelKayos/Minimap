/** Konten für Tests der Kontonamen an Sessions und Filtern (mehrere-konten/14). */
import { parse } from 'valibot'
import type { AccountView } from '@src/shared/accounts/account'
import { instanceId } from '@src/shared/sessions/provider-target'

export const FURTHER = 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11'

/** Ein Konto von Claude, wie das Fenster es bekommt. */
export const accountRow = (id: string, name: string): AccountView => ({
  ...{ id: parse(instanceId, id), name, provider: 'claude', folder: `/konten/${name}`, startable: true },
  first: id === 'claude'
})

export const twoAccounts = [accountRow('claude', 'Privat'), accountRow(FURTHER, 'Arbeit')]
