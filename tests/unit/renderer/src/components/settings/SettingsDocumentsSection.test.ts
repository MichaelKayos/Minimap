import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { absolutePath } from '@src/shared/brands'
import { readerDefaults, settingDefaults, type SettingValues } from '@src/shared/settings'
import { READER_UNDO_MS } from '@src/renderer/src/composables/use-reader-reset'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import SettingsDocumentsSection from '@src/renderer/src/components/settings/SettingsDocumentsSection.vue'
import SettingsPage from '@src/renderer/src/components/settings/SettingsPage.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.useRealTimers()
})

const folder = '/projekte/demo'
const history = { enabled: true, days: 30, perFile: 50, mib: 250 }

async function documents(values: Partial<SettingValues> = {}, language: 'de' | 'en' = 'de') {
  const result = mountWithApp(SettingsDocumentsSection, {
    language,
    attach: true,
    api: { settings: { all: () => Promise.resolve({ ...settingDefaults(), ...values }) } }
  })
  mounted = result.wrapper
  useEnvironmentStore().environment = { name: 'demo', path: absolutePath(folder) }
  useSettingsStore().follow()
  await flushPromises()
  return result
}

type Wrapper = Awaited<ReturnType<typeof documents>>['wrapper']
const heading = (wrapper: Wrapper, setting: string) => wrapper.get(`h2[data-setting="${setting}"]`)
const button = (wrapper: Wrapper, text: string) => {
  const found = wrapper.findAll('button').find((candidate) => candidate.text() === text)
  if (!found) throw new Error(`Knopf „${text}“ fehlt`)
  return found
}

describe('Einstellungen › Dokumente: Geltung an den Unterüberschriften (app-rahmen/85, Entscheidung 16)', () => {
  it('„Alle Ordner“ an Lesedarstellung und Historie, „Dieser Ordner“ an den Bildfreigaben', async () => {
    const { wrapper } = await documents()
    expect(heading(wrapper, 'reader').get('.scope').text()).toBe('Alle Ordner')
    expect(heading(wrapper, 'history').get('.scope').text()).toBe('Alle Ordner')
    expect(heading(wrapper, 'images').get('.scope').text()).toBe('Dieser Ordner')
  })

  it('Englisch aus dem Katalog', async () => {
    const { wrapper } = await documents({}, 'en')
    expect(heading(wrapper, 'reader').text()).toContain('Reset reading view')
    expect(heading(wrapper, 'images').get('.scope').text()).toBe('This folder')
  })
})

describe('Einstellungen › Dokumente › Lesedarstellung (app-rahmen/85)', () => {
  it('dieselben Felder wie der Dialog „Aa“ als Zeilen; jede Wahl gilt sofort und folgt einer Änderung von außen', async () => {
    const { wrapper, api } = await documents({ markdownReader: { ...readerDefaults(), theme: 'paper' } })
    expect(wrapper.get('[data-setting="reader-fields"]').classes()).toContain('rows')
    const theme = wrapper.get<HTMLSelectElement>('select[name=theme]')
    expect(theme.element.value).toBe('paper')
    await wrapper.get('select[name=font]').setValue('serif')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'markdownReader',
      value: { ...readerDefaults(), theme: 'paper', font: 'serif' }
    })
    await wrapper.get('select[name=markdown-mode]').setValue('split')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownMode', value: 'split' })
    api.emit('settings.changed', { key: 'markdownReader', value: { ...readerDefaults(), theme: 'light' } })
    await flushPromises()
    expect(theme.element.value).toBe('light')
  })

  it('„Lesedarstellung zurücksetzen“ setzt die Vorgaben; danach „Zurückgesetzt“ und „Rückgängig“ stellt den Stand davor her', async () => {
    const before = { ...readerDefaults(), theme: 'paper' as const, size: 20 }
    const { wrapper, api } = await documents({ markdownReader: before })
    await button(wrapper, 'Lesedarstellung zurücksetzen').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownReader', value: readerDefaults() })
    await flushPromises()
    expect(heading(wrapper, 'reader').get('[role=status]').text()).toBe('Zurückgesetzt')
    const undo = button(wrapper, 'Rückgängig')
    expect(document.activeElement).toBe(undo.element)
    await undo.trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownReader', value: before })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Zurückgesetzt')
    expect(document.activeElement).toBe(button(wrapper, 'Lesedarstellung zurücksetzen').element)
  })

  it('auf der Seite: das Setzen zeichnet den Abschnitt nicht neu, „Rückgängig“ bleibt stehen', async () => {
    const before = { ...readerDefaults(), font: 'mono' as const }
    const { wrapper, api } = mountWithApp(SettingsPage, {
      attach: true,
      api: { settings: { all: () => Promise.resolve({ ...settingDefaults(), markdownReader: before }) } }
    })
    mounted = wrapper
    useSettingsStore().follow()
    useSettingsPageStore().open('documents')
    await flushPromises()
    await vi.dynamicImportSettled()
    await flushPromises()
    await button(wrapper, 'Lesedarstellung zurücksetzen').trigger('click')
    // Der Hauptprozess meldet den neuen Wert an alle Fenster, auch an dieses.
    api.emit('settings.changed', { key: 'markdownReader', value: readerDefaults() })
    await flushPromises()
    expect(wrapper.text()).toContain('Zurückgesetzt')
    await button(wrapper, 'Rückgängig').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownReader', value: before })
  })

  it('„Rückgängig“ steht einige Sekunden; nach dem Aushängen feuert die Frist nicht mehr', async () => {
    const { wrapper } = await documents()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await button(wrapper, 'Lesedarstellung zurücksetzen').trigger('click')
    vi.advanceTimersByTime(READER_UNDO_MS - 1)
    await flushPromises()
    expect(wrapper.text()).toContain('Rückgängig')
    vi.advanceTimersByTime(1)
    await flushPromises()
    expect(wrapper.text()).not.toContain('Rückgängig')
    await button(wrapper, 'Lesedarstellung zurücksetzen').trigger('click')
    expect(vi.getTimerCount()).toBe(1)
    wrapper.unmount()
    mounted = undefined
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('Einstellungen › Dokumente › Lokale Historie ohne „Übernehmen“ (app-rahmen/85, Entscheidung 4)', () => {
  it('dieselben Grenzen wie der Dialog; kein „Übernehmen“; eine gültige Zahl gilt beim Verlassen des Feldes', async () => {
    const { wrapper, api } = await documents({ markdownHistory: history })
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Übernehmen')
    expect(wrapper.text()).not.toContain('Grenzen anwenden')
    const days = wrapper.get<HTMLInputElement>('input[name=history-days]')
    expect([days.attributes('min'), days.attributes('max')]).toEqual(['1', '3650'])
    expect(wrapper.get('input[name=history-perfile]').attributes('max')).toBe('500')
    expect(wrapper.get('input[name=history-mib]').attributes('max')).toBe('4096')
    await days.setValue('40')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownHistory', value: { ...history, days: 40 } })
  })

  it('ein ungültiger Wert wird nicht geschrieben, das Feld ist markiert und die Zeile nennt den Bereich', async () => {
    const { wrapper, api } = await documents({ markdownHistory: history })
    const perFile = wrapper.get<HTMLInputElement>('input[name=history-perfile]')
    await perFile.setValue('501')
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(perFile.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('[data-setting="history-perfile"] .state.error').text()).toBe('1 bis 500')
  })

  it('der Haken gilt sofort; ohne Historie sind die Zahlen gesperrt; eine Änderung von außen gilt auch hier', async () => {
    const { wrapper, api } = await documents({ markdownHistory: history })
    const enabled = wrapper.get<HTMLInputElement>('input[name=history-enabled]')
    await enabled.setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownHistory', value: { ...history, enabled: false } })
    await flushPromises()
    expect(wrapper.get('input[name=history-days]').attributes('disabled')).toBeDefined()
    api.emit('settings.changed', { key: 'markdownHistory', value: { ...history, enabled: true, mib: 12 } })
    await flushPromises()
    expect(enabled.element.checked).toBe(true)
    expect(wrapper.get<HTMLInputElement>('input[name=history-mib]').element.value).toBe('12')
    expect(wrapper.get('input[name=history-days]').attributes('disabled')).toBeUndefined()
  })
})

describe('Einstellungen › Dokumente › Freigaben externer Bilder (app-rahmen/85)', () => {
  it('die Hosts des geöffneten Ordners natürlich sortiert, mit Zustand als Wort', async () => {
    const { wrapper } = await documents({
      markdownImageAccess: {
        '/anderer/ordner': { 'fremd.example.org': 'allow' },
        [folder]: { 'bilder-10.example.org': 'allow', 'bilder-2.example.org': 'block' }
      }
    })
    const rows = wrapper.findAll('[data-setting^="image-"]')
    expect(rows.map((row) => row.get('.settings-row-label').text())).toEqual([
      'bilder-2.example.org',
      'bilder-10.example.org'
    ])
    expect(rows.map((row) => row.get('.state').text())).toEqual(['Blockiert', 'Erlaubt'])
    expect(rows[0]!.get('button').attributes('aria-label')).toBe('Freigabe für bilder-2.example.org entfernen')
  })

  it('„Entfernen“ nimmt den Host heraus; mit dem letzten verschwindet der Ordner aus markdownImageAccess', async () => {
    const other = { '/anderer/ordner': { 'fremd.example.org': 'allow' as const } }
    const { wrapper, api } = await documents({
      markdownImageAccess: { ...other, [folder]: { 'b.example.org': 'block', 'a.example.org': 'allow' } }
    })
    const remove = () => wrapper.get('[data-setting^="image-"] button')
    await remove().trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'markdownImageAccess',
      value: { ...other, [folder]: { 'b.example.org': 'block' } }
    })
    await flushPromises()
    await remove().trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownImageAccess', value: other })
    await flushPromises()
    expect(wrapper.find('[data-setting^="image-"]').exists()).toBe(false)
    expect(wrapper.get('.settings-empty').text()).toBe('Keine Freigaben')
  })
})
