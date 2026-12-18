import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../mount'
import { de } from '@src/shared/i18n/de'
import App from '@src/renderer/src/App.vue'

enableAutoUnmount(afterEach)

let finishLoading: () => void
vi.mock('@src/renderer/src/components/frame/EnvironmentView.vue', async () => {
  await new Promise<void>((resolve) => (finishLoading = resolve))
  return { __esModule: true, default: { template: '<div class="environment" />' } }
})

it('zeigt den Projektnamen und den Ladekreis, bis die Umgebungsansicht geladen ist', async () => {
  const { wrapper } = mountWithApp(App, {
    api: {
      app: {
        environment: async () => ({ name: 'Nordlicht', path: '/p/Nordlicht' }),
        claudeStatus: async () => ({ state: 'ok' })
      }
    }
  })
  expect(wrapper.get('.checking').text()).toBe(de.environment.app.opening)
  await vi.waitFor(() => expect(finishLoading).toBeDefined())
  const status = wrapper.get('.app-view [role="status"]')
  expect(status.text()).toBe(de.environment.app.loadingProject('Nordlicht'))
  expect(status.find('.spinner').exists()).toBe(true)
  finishLoading()
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(wrapper.find('.checking').exists()).toBe(false)
  expect(wrapper.find('.environment').exists()).toBe(true)
})
