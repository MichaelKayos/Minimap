import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import WorkContextOverview from '@src/renderer/src/components/work-contexts/WorkContextOverview.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import type { StoreInfo } from '@src/shared/work-contexts/deletion'
import { mountWithApp } from '@tests/unit/mount'

// Übersicht der Arbeitsstände: Platzbedarf und Rücksicherung als Wert und Wort (S-60, S-61; ADR 0028).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function mount(info: StoreInfo) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  const { wrapper, api } = mountWithApp(WorkContextOverview, {
    pinia,
    api: {
      workContexts: { list: () => Promise.resolve({ value: [] }) },
      workContextDeletion: { store: () => Promise.resolve({ value: info }) }
    } as never
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api }
}

describe('Bestand in der Übersicht (S-60, S-61)', () => {
  it('nennt den Platzbedarf als Wert und ohne Rücksicherung kein Zustandswort', async () => {
    const { wrapper } = await mount({ bytes: 2 * 1024 * 1024, restored: { contexts: 0, grants: 0 } })
    expect(wrapper.get('.store dt').text()).toBe('Speicher')
    expect(wrapper.get('.store dd').text()).toBe('2 MB')
    expect(wrapper.find('.restored').exists()).toBe(false)
  })

  it('meldet nach einer Rücksicherung erneut Gelöschtes und Widerrufenes als Zustandswort', async () => {
    const { wrapper } = await mount({ bytes: 4096, restored: { contexts: 1, grants: 2 } })
    expect(wrapper.get('.restored').text()).toBe(
      'Nach Rücksicherung erneut angewendet · 1 Stand gelöscht · 2 Freigaben widerrufen'
    )
  })
})
