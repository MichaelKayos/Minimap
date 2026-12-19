import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { absolutePath } from '@src/shared/brands'
import { messagesFor } from '@src/shared/i18n'
import { targets } from '@src/shared/provider-settings'
import { settingDefaults } from '@src/shared/settings'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { defaultDeliverySettings } from '@src/shared/agent-inbox/delivery'
import { settingEntries, shownEntries } from '@src/renderer/src/settings/setting-entries'
import { sectionIds, type SectionId } from '@src/renderer/src/settings/settings-sections'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { useInboxViewStore } from '@src/renderer/src/stores/inbox-view'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import SettingsPage from '@src/renderer/src/components/settings/SettingsPage.vue'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { seedWorkflow } from '../workflow/test-support'

// Der Filterindex der Seite (app-rahmen/84, Entscheidung 7): Jeder Eintrag springt zu einer Zeile, die es gibt.

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const de = messagesFor('de')

/** Die Seite mit einem Abschnitt; jede Zeile mit Bedingung (Direktmodus, Vertrauen der Inbox) erscheint. */
async function page(section: SectionId) {
  const api = createFakeApi({
    app: {
      trayAvailable: () => Promise.resolve(true),
      environment: () => Promise.resolve({ name: 'demo' } as never)
    },
    settings: { all: () => Promise.resolve(settingDefaults()) },
    inbox: {
      background: () => Promise.resolve('off'),
      reviewRoles: () => Promise.resolve({ value: [] }),
      diagnose: () => Promise.resolve({ reason: 'unavailable' })
    },
    inboxAccess: { list: () => Promise.resolve({ value: { trust: 'approval', grants: [] } }) },
    git: { setupApproval: () => Promise.resolve({}) },
    workflow: { checkRoot: () => Promise.resolve(null) }
  })
  api.answer(contract.providers.targets, () => [targets.background, targets.chat, targets.direct])
  api.answer(contract.autopilot.config, () => DEFAULT_AUTOPILOT)
  // Die Kontexte je Modell erscheinen nur mit einem installierten Modell (ollama-integration/09).
  api.answer(contract.ollama.status, () => ({
    availability: { state: 'ready' as const, version: '0.13.0' },
    models: [{ name: 'qwen3:1.7b', size: 1, tools: true, thinking: false, contextLength: null }]
  }))
  const { pinia } = seedWorkflow()
  const result = mountWithApp(SettingsPage, { api, pinia, attach: true })
  mounted = result.wrapper
  useEnvironmentStore().environment = { name: 'demo', path: absolutePath('/projekte/demo') }
  useSettingsStore().follow()
  useInboxDelivery().snapshot = {
    revision: 1,
    deliveries: [],
    settings: defaultDeliverySettings,
    pausedThreads: [],
    authStatus: 'signed-in',
    journalAvailable: true
  }
  useInboxViewStore().ready = true
  useSettingsPageStore().open(section)
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  return result
}

describe('Filterindex der Seite Einstellungen (app-rahmen/84, Entscheidung 7)', () => {
  it.each(sectionIds)(
    'jeder Eintrag für „%s“ hat seine Zeile, wenn der Abschnitt gezeigt wird',
    async (section) => {
      const settings = settingEntries(de)
        .filter((entry) => entry.section === section)
        .map((entry) => entry.setting)
      expect(settings.length, section).toBeGreaterThan(0)
      const { wrapper } = await page(section)
      const inner = wrapper.get('.settings-page-inner')
      for (const setting of settings) expect(inner.find(`[data-setting="${setting}"]`).exists(), setting).toBe(true)
      // Jeder Fall lädt die ganze Seite und ihren Abschnitt erst beim Zeigen; ausgelastet braucht das länger als 5 s.
    },
    15_000
  )

  it('der Austausch der Inbox ist nur ein Treffer, solange die Inbox läuft', () => {
    const exchange = (running: string[]) =>
      shownEntries(de, new Set(running)).some((entry) => entry.setting === 'inbox-exchange')
    expect(exchange(['inbox'])).toBe(true)
    expect(exchange([])).toBe(false)
    expect(shownEntries(de, new Set()).some((entry) => entry.section.startsWith('inbox-'))).toBe(false)
  })
})
