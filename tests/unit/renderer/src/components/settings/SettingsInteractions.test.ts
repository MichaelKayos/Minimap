/**
 * Gruppe „Entscheidungen“ der Seite Einstellungen (agent-driven-interactions/10, verankert wie die Inbox in
 * app-rahmen/87): ein Abschnitt für den geöffneten Ordner mit der Aktivierung, nur solange die Erweiterung läuft.
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { interactionAccess, type InteractionAccessState } from '@src/shared/contract/interaction-access'
import { native } from '@src/shared/contract/native'
import { settingDefaults, type SettingValues } from '@src/shared/settings'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import SettingsPage from '@src/renderer/src/components/settings/SettingsPage.vue'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const state: InteractionAccessState = {
  choice: 'default',
  globalDefault: false,
  active: false,
  source: 'default',
  available: true
}

async function page(values: Partial<SettingValues> = {}) {
  const api = createFakeApi({ settings: { all: () => Promise.resolve({ ...settingDefaults(), ...values }) } })
  api.answer(interactionAccess.state, () => state)
  api.answer(native.capabilities, () => ({
    value: { version: '2.1.353', models: [], profiles: ['read-only' as const], features: { interactions: 'confirmed' } }
  }))
  const result = mountWithApp(SettingsPage, { api, attach: true })
  mounted = result.wrapper
  useEnvironmentStore().environment = { name: 'demo', path: absolutePath('/projekte/demo') }
  useSettingsStore().follow()
  useSettingsPageStore().open('interactions')
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  return result.wrapper
}

const pickOptions = (wrapper: Awaited<ReturnType<typeof page>>) =>
  wrapper.findAll('select.settings-page-pick option').map((option) => option.text())

describe('Gruppe Entscheidungen der Seite Einstellungen (agent-driven-interactions/10)', () => {
  it('läuft die Erweiterung, zeigt der Abschnitt für diesen Ordner die Aktivierung mit Zustandswort', async () => {
    const wrapper = await page({ sidebarCollapsed: true })
    expect(useSettingsPageStore().section).toBe('interactions')
    expect(wrapper.get('h1').text()).toBe('Entscheidungen')
    expect(wrapper.get('.settings-page-head .scope').text()).toBe('Dieser Ordner · demo')
    expect(pickOptions(wrapper)).toContain('Entscheidungen')
    const row = wrapper.get('.settings-page-inner [data-setting="interactions"]')
    expect(row.get<HTMLSelectElement>('select[name="interactions-folder"]').element.value).toBe('default')
    expect(row.get('[role="status"]').text()).toBe('Inaktiv')
  })

  it('ist die Erweiterung aus, fehlt die Gruppe; stand ihr Abschnitt da, steht Allgemein da', async () => {
    const wrapper = await page({ sidebarCollapsed: true, pluginSwitches: { interactions: 'off' } })
    expect(pickOptions(wrapper)).not.toContain('Entscheidungen')
    expect(useSettingsPageStore().section).toBe('general')
    expect(wrapper.find('select[name="interactions-folder"]').exists()).toBe(false)
  })
})
