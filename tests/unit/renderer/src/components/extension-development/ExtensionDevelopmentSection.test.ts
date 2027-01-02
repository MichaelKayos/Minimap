/**
 * Der Abschnitt der Erweiterungs-Entwicklung (erweiterungen/32, vorher „Entwicklung“ aus 13, Abnahme 06):
 * Entwicklungsordner mit „Wählen…“ (der Ordner einer Erweiterung) und „Neue Erweiterung…“ mit Kennung im Fenster
 * eines Ordners, auch ohne gewählten Ordner. Kein eigener Schalter mehr. „Neu laden“ steht in der Zeile, nur an der
 * Erweiterung im Entwicklungsordner (Marke `development`).
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { mountWithApp } from '@tests/unit/mount'
import ExtensionDevelopmentSection from '@src/renderer/src/components/extension-development/ExtensionDevelopmentSection.vue'
import SettingsExtensions from '@src/renderer/src/components/extensions/SettingsExtensions.vue'
import type { ExtensionEntry } from '@src/renderer/src/extensions/extension-view'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { mergeSlots } from '@src/renderer/src/frame/plugin-slots'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

const folder = '/home/ada/code/kosten/.minimap/extensions/kosten'

async function section(state: { folder?: string; here: boolean }) {
  const mounted = mountWithApp(ExtensionDevelopmentSection, {})
  mounted.api.answer(contract.extensionDevelopment.state, () => state)
  mounted.api.answer(contract.extensionDevelopment.chooseFolder, () => ({ reason: 'cancelled' }))
  await flushPromises()
  // Der Stand kommt beim Erscheinen; hier nach dem Antworten noch einmal.
  await (await import('@src/renderer/src/stores/extension-development')).useExtensionDevelopmentStore().load()
  await flushPromises()
  return mounted
}

describe('Abschnitt der Erweiterungs-Entwicklung (erweiterungen/32)', () => {
  it('ohne Ordner das Wort dafür, „Wählen…“ fragt den Hauptprozess; kein Schalter', async () => {
    const { wrapper, api } = await section({ here: false })
    expect(wrapper.get('.folder .path').text()).toBe('Kein Ordner gewählt')
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false)
    await wrapper.get('.folder button').trigger('click')
    expect(api.extensionDevelopment.chooseFolder).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('der Ordner ist der einer Erweiterung: ein leiser Hinweis sagt, dass nur sie ohne Frage lädt', async () => {
    const { wrapper } = await section({ folder, here: true })
    expect(wrapper.get('.folder code.path').text()).toBe(folder)
    expect(wrapper.get('.folder .field-hint').text()).toBe(
      'Nur die Erweiterung in diesem Ordner lädt ohne Vertrauensfrage.'
    )
    wrapper.unmount()
  })

  it('„Neue Erweiterung…“ nur im Fenster eines Ordners, mit gültiger Kennung', async () => {
    const startPage = await section({ here: false })
    expect(startPage.wrapper.get('.not-here').text()).toBe('Neue Erweiterungen entstehen im Fenster eines Ordners.')
    expect(startPage.wrapper.find('input[name="extension-id"]').exists()).toBe(false)
    startPage.wrapper.unmount()
    const { wrapper } = await section({ here: true })
    const start = wrapper.get('.new-extension button')
    expect(start.attributes('disabled')).toBeDefined()
    await wrapper.get('input[name="extension-id"]').setValue('Kein Name')
    expect(start.attributes('disabled')).toBeDefined()
    await wrapper.get('input[name="extension-id"]').setValue('ticket-zaehler')
    expect(start.attributes('disabled')).toBeUndefined()
    await wrapper.get('form.new-extension').trigger('submit')
    expect(useDialogsStore().open).toBeDefined()
    wrapper.unmount()
  })

  it('„Neu laden“ in der Zeile nur an der Erweiterung im Entwicklungsordner', async () => {
    const entries: ExtensionEntry[] = [
      {
        id: 'kosten',
        name: { en: 'Costs' },
        origin: 'folder',
        state: { kind: 'on' },
        parts: 'main',
        development: true
      },
      { id: 'team', name: { en: 'Team' }, origin: 'folder', state: { kind: 'on' }, parts: 'renderer' }
    ]
    const { wrapper } = mountWithApp(SettingsExtensions, { props: { entries, origins: ['folder'] } })
    expect(wrapper.find('[data-extension="team"] .actions button').exists()).toBe(false)
    const reload = wrapper.get('[data-extension="kosten"] .actions button')
    expect(reload.attributes('aria-label')).toBe('Costs neu laden')
    await reload.trigger('click')
    expect(wrapper.emitted('reload')).toEqual([['kosten']])
    wrapper.unmount()
  })

  it.each([false, true])(
    'der Befehl „Neue Erweiterung…“ klappt die eigene Zeile auf und fokussiert den Abschnitt, auch im abgesicherten Start (%s)',
    async (safeMode) => {
      const own: ExtensionEntry = {
        id: 'extension-development',
        name: { en: 'Extension development' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'renderer'
      }
      const mounted = mountWithApp(SettingsExtensions, {
        props: { entries: [own], origins: ['core'], safeMode },
        attach: true
      })
      mounted.api.answer(contract.extensionDevelopment.state, () => ({ here: true }))
      // Standardmäßig aus: Der Abschnitt läuft erst, wenn die Erweiterung an ist (erweiterungen/37).
      useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { 'extension-development': 'on' } }
      usePluginSlotsStore().parts = [
        {
          id: 'extension-development',
          slots: { ...mergeSlots([]), settingsSections: { 'extension-development': ExtensionDevelopmentSection } },
          capabilities: {}
        }
      ]
      // Wie `openExtension` im Store der Seite nach dem Befehl (erweiterungen/32).
      await mounted.wrapper.setProps({ expand: { id: 'extension-development' } })
      await vi.waitFor(() => expect(document.activeElement?.closest('.extension-settings-block')).not.toBeNull())
      const row = mounted.wrapper.get('[data-extension="extension-development"] button[aria-expanded]')
      expect(row.attributes('aria-expanded')).toBe('true')
      mounted.wrapper.unmount()
    }
  )
})
