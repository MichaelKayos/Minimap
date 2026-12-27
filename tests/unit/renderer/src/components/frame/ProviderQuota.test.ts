import { describe, it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import { providers } from '@src/shared/contract/providers'
import { instanceId } from '@src/shared/sessions/provider-target'
import type { AccountView } from '@src/shared/accounts/account'
import { targets } from '@src/shared/provider-settings'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import ProviderQuota from '@src/renderer/src/components/frame/ProviderQuota.vue'

it('zeigt den höchsten Verbrauch pro Anbieter, trennt fehlende Werte und aktualisiert die Liste', async () => {
  const api = createFakeApi()
  const window = { reportedAt: Date.now(), resetsAt: Date.now() + 60000 }
  api.answer(providers.quotaIds, () => [targets.background.instanceId, targets.chat.instanceId])
  api.answer(providers.quota, ({ instanceId }) =>
    instanceId === targets.background.instanceId
      ? { instanceId, source: 'unavailable', windows: [] }
      : {
          instanceId,
          source: 'account',
          windows: [
            { ...window, minutes: 300, used: 0 },
            { ...window, minutes: 10080, used: 83 }
          ]
        }
  )
  const { wrapper } = mountWithApp(ProviderQuota, { api })
  try {
    await flushPromises()
    const indicators = wrapper.findAll('button[popovertarget]')
    expect(indicators.map((button) => button.text().replaceAll(/\s/g, ''))).toEqual(['—', '83%'])
    expect(indicators[1]?.attributes('aria-label')).toContain('Wöchentlich')
    expect(wrapper.findAll('.track')).toHaveLength(2)
    expect(wrapper.text()).toContain('Keine Kontodaten')
    api.answer(providers.quotaIds, () => [])
    await wrapper.get('header button').trigger('click')
    await flushPromises()
    expect(wrapper.find('article').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})

it('Ollama heißt mit Namen und „lokal“, ohne Kontodaten (G21)', async () => {
  const api = createFakeApi()
  api.answer(providers.quotaIds, () => [targets.ollama.instanceId])
  api.answer(providers.quota, ({ instanceId }) => ({ instanceId, source: 'unavailable', windows: [] }))
  const { wrapper } = mountWithApp(ProviderQuota, { api })
  try {
    await flushPromises()
    const [button] = wrapper.findAll('button[popovertarget]')
    expect(button?.attributes('aria-label')).toBe('Kontingente · Ollama · lokal')
    expect(button?.text()).toBe('lokal')
    expect(wrapper.get('article').text()).toBe('Ollamalokal')
    expect(wrapper.text()).not.toContain('Keine Kontodaten')
  } finally {
    wrapper.unmount()
  }
  const english = mountWithApp(ProviderQuota, { api, language: 'en' })
  try {
    await flushPromises()
    expect(english.wrapper.get('button[popovertarget]').attributes('aria-label')).toBe('Quota · Ollama · local')
  } finally {
    english.wrapper.unmount()
  }
})

describe('Mehrere Konten (mehrere-konten/09)', () => {
  const work = parse(instanceId, 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11')
  const claude = targets.background.instanceId
  const account = (id: typeof claude, name: string): AccountView => ({
    ...{ id, name, provider: 'claude', folder: '/konten/' + name, startable: true },
    first: id === claude
  })
  const used: Record<string, number> = { [claude]: 90, [work]: 5 }

  async function mounted(list: AccountView[]) {
    const api = createFakeApi()
    api.answer(contract.accounts.list, () => list)
    const ids = vi.fn(() => list.map(({ id }) => id))
    api.answer(providers.quotaIds, ids)
    api.answer(providers.quota, ({ instanceId }) => ({
      instanceId,
      source: 'account',
      windows: [{ minutes: 300, used: used[instanceId] ?? 0, resetsAt: null, reportedAt: Date.now() }]
    }))
    const { wrapper } = mountWithApp(ProviderQuota, { api })
    // In der App folgt die Liste mit dem Fenster (`App.vue`).
    useAccountsStore().follow()
    await flushPromises()
    const bar = () => wrapper.findAll('button[popovertarget]').map((button) => button.text().replaceAll(/\s/g, ''))
    return { api, wrapper, ids, bar }
  }

  it('zeigt ein einziges Konto wie bisher, auch umbenannt', async () => {
    const { wrapper, bar } = await mounted([account(claude, 'Privat')])
    expect(bar()).toEqual(['90%'])
    expect(wrapper.get('article strong').text()).toContain('Claude')
    expect(wrapper.html()).not.toContain('Privat')
    expect(wrapper.get('.indicators').classes()).not.toContain('accounts')
    wrapper.unmount()
  })

  it('zeigt jedes Konto mit Namen und eigenen Fenstern in der Reihenfolge des Eintragens, ohne Summe', async () => {
    const { wrapper, bar } = await mounted([account(claude, 'Privat'), account(work, 'Arbeit')])
    expect(bar()).toEqual(['Privat90%', 'Arbeit5%'])
    const label = wrapper.findAll('button[popovertarget]')[1]?.attributes('aria-label')
    expect(label).toContain('Kontingente · Arbeit · 5 Stunden')
    const articles = wrapper.findAll('article')
    expect(articles.map((article) => article.findAll('.window').length)).toEqual([1, 1])
    expect(articles.map((article) => article.attributes('data-provider'))).toEqual(['claude', 'claude'])
    expect(wrapper.text()).not.toMatch(/95|gesamt|summe|frei|wechsel/i)
    wrapper.unmount()
  })

  it('folgt einem neuen Namen ohne neue Abfrage und einem neuen Konto mit einer', async () => {
    const { api, wrapper, ids, bar } = await mounted([account(claude, 'Privat'), account(work, 'Arbeit')])
    expect(ids).toHaveBeenCalledOnce()
    api.emit('accounts.changed', [account(claude, 'Privat'), account(work, 'Kunde')])
    await flushPromises()
    expect(bar()).toEqual(['Privat90%', 'Kunde5%'])
    expect(ids).toHaveBeenCalledOnce()
    ids.mockReturnValue([claude])
    api.emit('accounts.changed', [account(claude, 'Privat')])
    await flushPromises()
    expect(bar()).toEqual(['90%'])
    wrapper.unmount()
  })
})
