import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../mount'
import { de } from '@src/shared/i18n/de'
import { settingDefaults, type SettingValues } from '@src/shared/settings'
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
  expect(wrapper.get('.startup-checklist').text()).toContain(de.environment.app.opening)
  expect(wrapper.get('[data-step=settings]').attributes('data-state')).toBe('running')
  await vi.waitFor(() => expect(finishLoading).toBeDefined())
  const status = wrapper.get('.app-view .startup-checklist')
  expect(status.get('[data-step=view]').attributes('data-state')).toBe('running')
  expect(status.get('[data-step=files]').attributes('data-state')).toBe('waiting')
  expect(status.text()).toContain(de.environment.app.loadingProject('Nordlicht'))
  expect(status.find('.spinner').exists()).toBe(true)
  finishLoading()
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(wrapper.find('.startup-checklist').exists()).toBe(false)
  expect(wrapper.find('.environment').exists()).toBe(true)
})

it('lädt die Einstellungen vor dem Fenster und erlaubt nach einem Fehler einen neuen Versuch', async () => {
  let release!: (values: SettingValues) => void
  const settings = new Promise<SettingValues>((resolve) => {
    release = resolve
  })
  const environment = vi.fn<() => Promise<null>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null)
  const { wrapper } = mountWithApp(App, {
    api: {
      settings: { all: () => settings },
      app: { environment, claudeStatus: async () => ({ state: 'ok' }) },
      environments: { recent: () => new Promise(() => {}) },
      sessions: { overviews: async () => ({}) }
    }
  })
  await flushPromises()
  expect(environment).not.toHaveBeenCalled()
  expect(wrapper.get('[data-step=environment]').attributes('data-state')).toBe('waiting')
  release(settingDefaults())
  await flushPromises()
  expect(wrapper.get('[data-step=environment]').attributes('data-state')).toBe('failed')
  await wrapper.get('.startup-checklist button').trigger('click')
  await flushPromises()
  expect(environment).toHaveBeenCalledTimes(2)
  expect(wrapper.get('[data-step=environment]').attributes('data-state')).toBe('done')
  expect(wrapper.get('[data-step=recent]').attributes('data-state')).toBe('running')
})
