/** Codex im Terminal im Dialog „Neue Session“: Was fehlt, steht mit dem nächsten Schritt da (mehrere-konten/15). */
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { CODEX_ACCOUNT } from '@src/shared/accounts/account'
import { de } from '@src/shared/i18n/de'
import { targets } from '@src/shared/provider-settings'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import { mountDialog, startButton } from './new-session-dialog-fakes'

const all = async () => Object.values(targets)

it('nennt bei fehlender Codex-CLI den Grund und den nächsten Schritt und sperrt den Start (mehrere-konten/15)', async () => {
  const { wrapper } = await mountDialog(
    { name: '', prompt: 'Test', target: targets.direct },
    { providers: { targets: all, offer: async () => ({ reason: 'not-installed' }) } }
  )
  expect(wrapper.get('small[role=status]').text()).toBe(de.providerSettings.missing)
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  wrapper.unmount()
})

it('nennt eine abgemeldete Codex-CLI mit dem nächsten Schritt, der Start bleibt möglich (mehrere-konten/15)', async () => {
  const account = { ...CODEX_ACCOUNT, folder: '~/.codex', first: true, fixed: true as const, startable: true }
  const list = async () => [{ ...account, state: { kind: 'signed-out' as const } }]
  const check = vi.fn(async () => undefined)
  const { wrapper } = await mountDialog(
    { name: '', prompt: 'Test', target: targets.background },
    { providers: { targets: all }, accounts: { list, check } }
  )
  // In der App folgt das Fenster der Liste (`App.vue`).
  useAccountsStore().follow()
  expect(check).not.toHaveBeenCalled()
  await wrapper.get('select.session-provider').setValue('codex')
  await flushPromises()
  expect(check).toHaveBeenCalledExactlyOnceWith({ id: 'codex' })
  expect(wrapper.get('small[role=status]').text()).toContain(de.providerSettings.codexSignedOut)
  expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
  wrapper.unmount()
})
