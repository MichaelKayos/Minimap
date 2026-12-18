import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { providers } from '@src/shared/contract/providers'
import { targets } from '@src/shared/provider-settings'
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
