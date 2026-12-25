import { parse } from 'valibot'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import type { AccountView } from '@src/shared/accounts/account'
import { instanceId } from '@src/shared/sessions/provider-target'
import SessionOverview from '@src/renderer/src/components/sessions/SessionOverview.vue'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { fakeApi } from '@tests/unit/api-module'
import { renderHtml, squeeze } from '../render.testutil'

/** Eine Teilliste sagt, wessen Sessions fehlen (mehrere-konten/03). */

const account = (id: string, name: string): AccountView => ({
  id: parse(instanceId, id),
  provider: 'claude',
  name,
  folder: `~/.${name}`,
  first: id === 'claude',
  startable: true
})
const views = [
  ['Seitenleiste', SessionTree, {}],
  ['Übersicht', SessionOverview, { hidden: false, environmentPath: '/a' }]
] as const

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
  useSessionsStore().sessions = []
  useAccountsStore().accounts = [
    account('claude', 'Privat'),
    account('claude:a', 'Arbeit'),
    account('claude:k', 'Kunde')
  ]
})

it.each(views)('nennt in der %s die Konten, deren Sessions fehlen', async (_name, view, props) => {
  useSessionsStore().unreadAccounts = ['claude:a']
  expect(squeeze(await renderHtml(view, props))).toMatch(/role="status"[^>]*>Sessions von „Arbeit“ nicht lesbar</)
  useSessionsStore().unreadAccounts = ['claude:a', 'claude:k']
  expect(await renderHtml(view, props)).toContain('Sessions von „Arbeit“, „Kunde“ nicht lesbar')
})

it.each(views)(
  'zeigt in der %s nichts, wenn alle lesbar sind oder es nur ein Konto gibt',
  async (_name, view, props) => {
    expect(await renderHtml(view, props)).not.toContain('nicht lesbar')
    useSessionsStore().unreadAccounts = ['claude']
    useAccountsStore().accounts = [account('claude', 'Privat')]
    expect(await renderHtml(view, props)).not.toContain('nicht lesbar')
  }
)
