import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { absolutePath } from '@src/shared/brands'
import { settingDefaults, type SettingValues } from '@src/shared/settings'
import { RIBBON_AREAS } from '@src/shared/ribbon-areas'
import type { SectionId } from '@src/renderer/src/settings/settings-sections'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import SettingsPage from '@src/renderer/src/components/settings/SettingsPage.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const folder = '/projekte/demo'

/** Die Abschnitte laden erst beim Zeigen (`SettingsSection.vue`). */
async function settled(): Promise<void> {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

async function page(
  section: SectionId = 'general',
  values: Partial<SettingValues> = {},
  language: 'de' | 'en' = 'de',
  tray = true
) {
  const inboxAnswers = {
    inboxExchange: { run: () => Promise.resolve({ state: 'templates' as const, items: [] }) },
    inboxAccess: { list: () => Promise.resolve({ value: { trust: 'approval' as const, grants: [] } }) },
    inbox: { reviewRoles: () => Promise.resolve({ value: [] }) }
  }
  const result = mountWithApp(SettingsPage, {
    language,
    attach: true,
    api: {
      app: { trayAvailable: () => Promise.resolve(tray) },
      settings: { all: () => Promise.resolve({ ...settingDefaults(), ...values }) },
      ...inboxAnswers
    }
  })
  mounted = result.wrapper
  useEnvironmentStore().environment = { name: 'demo', path: absolutePath(folder) }
  useSettingsStore().follow()
  useSettingsPageStore().open(section)
  await settled()
  return result
}

type Page = Awaited<ReturnType<typeof page>>['wrapper']
const names = (wrapper: Page) => wrapper.findAll('select[name], input[name]').map((field) => field.attributes('name'))

describe('Seite Einstellungen: ein Abschnitt zur Zeit (app-rahmen/84, Entscheidungen 3 und 16)', () => {
  it('zeigt genau einen Abschnitt; der Titel heißt wie die Gruppe, ohne Geltung im Kopf', async () => {
    const { wrapper } = await page('documents')
    expect(wrapper.findAll('h1')).toHaveLength(1)
    expect(wrapper.get('h1').text()).toBe('Dokumente')
    expect(wrapper.get('.settings-page').attributes('data-section')).toBe('documents')
    expect(wrapper.find('.settings-page-head .scope').exists()).toBe(false)
    expect(wrapper.findAll('h2').map((heading) => heading.attributes('data-setting'))).toEqual([
      'reader',
      'history',
      'images'
    ])
    expect(wrapper.find('select[name=language]').exists()).toBe(false)
  })

  it('bei Unterpunkten steht der Titel als „Gruppe / Abschnitt“', async () => {
    const { wrapper } = await page('connections')
    expect(wrapper.get('h1').text()).toBe('Anbieter / Verbindungen und Diagnose')
  })

  it('gilt der ganze Abschnitt nur für diesen Ordner, steht „Dieser Ordner · <Name>“ rechts im Kopf', async () => {
    const { wrapper } = await page('autopilot')
    expect(wrapper.get('h1').text()).toBe('Autopilot')
    expect(wrapper.get('.settings-page-head .scope').text()).toBe('Dieser Ordner · demo')
  })

  it('Englisch aus dem Katalog', async () => {
    const { wrapper } = await page('inbox-communication', {}, 'en')
    expect(wrapper.get('h1').text()).toBe('Inbox / Communication')
    expect(wrapper.get('.settings-page-head .scope').text()).toBe('This folder · demo')
  })

  it('ein neuer Abschnitt gibt dem Titel den Fokus', async () => {
    const { wrapper } = await page()
    useSettingsPageStore().open('extensions')
    await settled()
    expect(wrapper.get('h1').text()).toBe('Erweiterungen')
    expect(document.activeElement).toBe(wrapper.get('h1').element)
  })

  it('je Abschnitt bis Welle 2 die frühere Gruppe; zusammen nur die Einstellungen von früher, kein Zustand', async () => {
    const shown: (string | undefined)[] = []
    for (const section of ['general', 'documents', 'providers', 'autopilot', 'extensions', 'mcp-server'] as const) {
      const { wrapper } = await page(section)
      shown.push(...names(wrapper))
      mounted?.unmount()
      mounted = undefined
    }
    expect(shown.sort()).toEqual(
      [
        'auto-save',
        'close-button',
        'exchange-action',
        'exchange-entry',
        'exchange-path',
        'history-enabled',
        'history-days',
        'history-perfile',
        'history-mib',
        'font',
        'language',
        'leading',
        'link-preview',
        'markdown-double-click',
        'markdown-mode',
        'selection-actions',
        'short-code',
        'theme',
        'width',
        ...RIBBON_AREAS.map((area) => `ribbon-${area}`),
        // Die Kontexthinweise im nativen Chat (M15, D41).
        ...[0, 1, 2].map((index) => `context-threshold-${index}`),
        // Abgesicherter Modus von Claude Code (agenten-zugriff/11).
        'claude-safe-mode',
        'extension-system-monitor',
        'extension-harness-details',
        'extension-git-control-center',
        'extension-inbox',
        'extension-interactions',
        'extension-canvas',
        'extension-worktrees',
        'extension-pull-requests',
        'extension-github-control-center',
        'extension-azure-devops',
        // Seit erweiterungen/32 eine Kern-Erweiterung mit Schalter statt des Kästchens „Entwicklermodus“.
        'extension-extension-development',
        // Seit erweiterungen/36 eine Kern-Erweiterung mit Schalter, frisch an.
        'extension-design-studio',
        'extension-diagrams',
        // Seit erweiterungen/31 eine Kern-Erweiterung mit Schalter, frisch an.
        'extension-studio-assistants',
        'mcp-with-app',
        'mcp-port',
        'mcp-server-extensions',
        'mcp-server-inbox',
        'mcp-server-minimap'
      ].sort()
    )
  })

  it('Tastatur: jedes Feld liegt in der Tab-Reihenfolge, nur der Titel nimmt den Fokus ohne Tab', async () => {
    const { wrapper } = await page('documents', {
      markdownImageAccess: { [folder]: { 'bilder.example.org': 'allow' } }
    })
    for (const control of wrapper.findAll('select, input, button')) {
      expect(control.attributes('tabindex')).toBeUndefined()
      expect(control.attributes('disabled')).toBeUndefined()
    }
    for (const button of wrapper.findAll('button')) expect(['button', 'submit']).toContain(button.attributes('type'))
    expect(wrapper.get('h1').attributes('tabindex')).toBe('-1')
  })
})

describe('Seite Einstellungen ohne Gliederung (app-rahmen/84, Entscheidung 3)', () => {
  it('mit Gliederung in der Seitenleiste: weder Filter noch Auswahlfeld auf der Seite', async () => {
    const { wrapper } = await page()
    expect(wrapper.get('.settings-page').attributes('data-outline')).toBe('shown')
    expect(wrapper.find('.settings-page-pick').exists()).toBe(false)
    expect(wrapper.find('input.settings-filter').exists()).toBe(false)
  })

  it('eingeklappte Seitenleiste: Filter und Auswahlfeld „Gruppe › Abschnitt“ oben; die Wahl zeigt den Abschnitt', async () => {
    const { wrapper } = await page('general', { sidebarCollapsed: true })
    expect(wrapper.get('.settings-page').attributes('data-outline')).toBe('hidden')
    expect(wrapper.get('input.settings-filter').attributes('aria-label')).toBe('Einstellungen filtern')
    const pick = wrapper.get<HTMLSelectElement>('select.settings-page-pick')
    expect(pick.attributes('aria-label')).toBe('Abschnitt')
    expect(pick.findAll('option').map((option) => option.text())).toEqual([
      'Allgemein',
      'Dokumente',
      'Ordner',
      'Anbieter › Vorgaben',
      'Anbieter › Konten',
      'Anbieter › Verbindungen und Diagnose',
      'Anbieter › Aufruf',
      'Anbieter › Ollama',
      'Inbox › Nachrichten',
      'Inbox › Ausführung',
      'Inbox › Kommunikation',
      'Inbox › Verbindungen und Diagnose',
      'Entscheidungen',
      'Autopilot',
      'Workflow › Board',
      'Workflow › Vorlagen',
      'Erweiterungen',
      'MCP-Server'
    ])
    await pick.setValue('connections')
    await settled()
    expect(useSettingsPageStore().section).toBe('connections')
    expect(wrapper.get('h1').text()).toBe('Anbieter / Verbindungen und Diagnose')
  })

  it('ohne laufende Inbox fehlt ihre Gruppe; stand ihr Abschnitt da, steht Allgemein da', async () => {
    const { wrapper } = await page('inbox-messages', { sidebarCollapsed: true, pluginSwitches: { inbox: 'off' } })
    const options = wrapper.findAll('select.settings-page-pick option').map((option) => option.text())
    expect(options.some((option) => option.startsWith('Inbox'))).toBe(false)
    expect(useSettingsPageStore().section).toBe('general')
  })
})

describe('Seite Einstellungen: Filter springt zur Zeile (app-rahmen/84, Entscheidung 7)', () => {
  it('Enter öffnet den ersten Treffer, die Zeile ist kurz markiert und ihr Feld hat den Fokus; der Filter ist leer', async () => {
    const { wrapper } = await page('documents', { sidebarCollapsed: true })
    const filter = wrapper.get<HTMLInputElement>('input.settings-filter')
    await filter.setValue('sprache')
    expect(wrapper.findAll('button.hit').map((hit) => hit.text())).toEqual(['SpracheAllgemein'])
    await filter.trigger('keydown', { key: 'Enter' })
    await settled()
    expect(useSettingsPageStore().section).toBe('general')
    expect(useSettingsPageStore().query).toBe('')
    const row = wrapper.get('[data-setting="language"]')
    await vi.waitFor(() => expect(row.attributes('data-flash')).toBe(''))
    expect(document.activeElement).toBe(row.get('select').element)
    // Die Markierung ist kurz.
    await vi.waitFor(() => expect(row.attributes('data-flash')).toBeUndefined(), { timeout: 2000 })
  })

  it('ohne Treffer „Keine Einstellung“ als Status', async () => {
    const { wrapper } = await page('general', { sidebarCollapsed: true })
    await wrapper.get('input.settings-filter').setValue('zzz')
    expect(wrapper.get('.no-hits').text()).toBe('Keine Einstellung')
    expect(wrapper.get('.no-hits').attributes('role')).toBe('status')
  })

  it('fehlt die Zeile im Abschnitt, bleibt der Fokus auf dem Titel', async () => {
    const { wrapper } = await page('general', { sidebarCollapsed: true })
    useSettingsPageStore().open('documents', 'history-fehlt')
    await settled()
    await new Promise((resolve) => setTimeout(resolve, 1100))
    expect(wrapper.find('[data-flash]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('h1').element)
  })
})
