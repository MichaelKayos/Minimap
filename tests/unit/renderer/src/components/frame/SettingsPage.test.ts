import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { absolutePath } from '@src/shared/brands'
import { readerDefaults, settingDefaults, type SettingValues } from '@src/shared/settings'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { RIBBON_AREAS } from '@src/shared/ribbon-areas'
import SettingsPage from '@src/renderer/src/components/frame/SettingsPage.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const folder = '/projekte/demo'

async function page(values: Partial<SettingValues> = {}, language: 'de' | 'en' = 'de', tray = true) {
  const result = mountWithApp(SettingsPage, {
    language,
    attach: true,
    api: {
      app: { trayAvailable: () => Promise.resolve(tray) },
      settings: { all: () => Promise.resolve({ ...settingDefaults(), ...values }) }
    }
  })
  mounted = result.wrapper
  useEnvironmentStore().environment = { name: 'demo', path: absolutePath(folder) }
  useSettingsStore().follow()
  await flushPromises()
  return result
}

/** Jedes Feld der Seite: Auswahl, Eingabe und Knopf. */
const controls = (wrapper: Awaited<ReturnType<typeof page>>['wrapper']) => wrapper.findAll('select, input, button')

describe('Seite Einstellungen: Gruppen (app-rahmen/75)', () => {
  it('zeigt Allgemein, Dokumente, Anbieter, Dieser Ordner, Erweiterungen und MCP-Server in dieser Reihenfolge, je Abschnitt mit h2 und fester ID', async () => {
    const { wrapper } = await page()
    expect(wrapper.get('h1').text()).toBe('Einstellungen')
    const sections = wrapper.findAll('section.settings-group')
    expect(sections.map((section) => section.attributes('id'))).toEqual([
      'settings-general',
      'settings-documents',
      'settings-providers',
      'settings-folder',
      // Die Erweiterungen (erweiterungen/07, Abnahme 06), direkt danach die MCP-Server (mcp-server/07).
      'settings-extensions',
      'settings-mcp-server'
    ])
    expect(sections.map((section) => section.get('h2').text())).toEqual([
      'Allgemein',
      'Dokumente',
      'Anbieter',
      'Dieser Ordner',
      'Erweiterungen',
      'MCP-Server'
    ])
    expect(sections[1]!.findAll('h3').map((heading) => heading.text())).toEqual([
      'Lesedarstellung',
      'Lokale Historie',
      'Freigaben externer Bilder'
    ])
  })

  it('zeigt nur die Einstellungen aus dem Ticket, keinen Zustand wie Breiten oder Darstellungsumschalter', async () => {
    const { wrapper } = await page()
    const names = wrapper
      .findAll('select[name], input[name]')
      .map((field) => field.attributes('name'))
      .sort()
    expect(names).toEqual(
      [
        'auto-save',
        'close-button',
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
        // Die Bereiche in der Leiste (app-rahmen/77).
        ...RIBBON_AREAS.map((area) => `ribbon-${area}`),
        // Die Kontexthinweise im nativen Chat (M15, D41).
        ...[0, 1, 2].map((index) => `context-threshold-${index}`),
        // Die Schalter der Kern-Erweiterungen (erweiterungen/07, Inbox, Canvas und Worktrees seit 08).
        'extension-system-monitor',
        'extension-inbox',
        'extension-canvas',
        'extension-worktrees',
        // Der Schalter des Entwicklermodus (erweiterungen/13).
        'extensions-developer',
        // Der MCP-Endpunkt und die Schalter seiner Server (mcp-server/07).
        'mcp-with-app',
        'mcp-port',
        'mcp-server-extensions',
        'mcp-server-inbox'
      ].sort()
    )
    const text = wrapper.text()
    for (const word of ['Seitenleiste', 'Raster', 'Gruppiert', 'Ribbon']) expect(text).not.toContain(word)
  })

  it('Englisch aus dem Katalog', async () => {
    const { wrapper } = await page({}, 'en')
    expect(wrapper.get('h1').text()).toBe('Settings')
    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual([
      'General',
      'Documents',
      'Providers',
      'This folder',
      'Extensions',
      'MCP servers'
    ])
  })

  it('Tastatur: jedes Feld liegt in der Tab-Reihenfolge, nur die Überschriften der Gruppen nehmen den Fokus ohne Tab', async () => {
    const { wrapper } = await page({ markdownImageAccess: { [folder]: { 'bilder.example.org': 'allow' } } })
    for (const control of controls(wrapper)) expect(control.attributes('tabindex')).toBeUndefined()
    // Die Anbieter sperren nur „Zurücksetzen“ ohne eigenen Programmpfad (SettingsProviders.test.ts).
    for (const control of controls(wrapper).filter((control) => !control.element.closest('#settings-providers')))
      expect(control.attributes('disabled')).toBeUndefined()
    for (const button of wrapper.findAll('button')) expect(['button', 'submit']).toContain(button.attributes('type'))
    expect(wrapper.findAll('h2').map((heading) => heading.attributes('tabindex'))).toEqual([
      '-1',
      '-1',
      '-1',
      '-1',
      '-1',
      '-1'
    ])
  })
})

describe('Seite Einstellungen: Allgemein', () => {
  it('Sprache geht über den Hauptprozess (setLanguageSetting), nicht über settings.set, und folgt der Wahl im Menü', async () => {
    const { wrapper, api } = await page()
    const select = wrapper.get<HTMLSelectElement>('select[name=language]')
    expect(select.findAll('option').map((option) => option.text())).toEqual(['Wie das System', 'Deutsch', 'English'])
    expect(select.element.value).toBe('system')
    await select.setValue('en')
    expect(api.app.setLanguage).toHaveBeenLastCalledWith('en')
    expect(api.settings.set).not.toHaveBeenCalled()
    api.emit('settings.changed', { key: 'language', value: 'de' })
    await flushPromises()
    expect(select.element.value).toBe('de')
  })

  it('Automatisch speichern setzt autoSave und zeigt die Wahl im Menü', async () => {
    const { wrapper, api } = await page({ autoSave: true })
    const box = wrapper.get<HTMLInputElement>('input[name=auto-save]')
    expect(box.element.checked).toBe(true)
    await box.setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'autoSave', value: false })
    api.emit('settings.changed', { key: 'autoSave', value: true })
    await flushPromises()
    expect(box.element.checked).toBe(true)
  })
})

describe('Seite Einstellungen: Knopf Schließen (ADR 0025, app-rahmen/80)', () => {
  it('zeigt „In den Tray“ als Vorgabe und setzt closeButton; ein anderes Fenster folgt über settings.changed', async () => {
    const { wrapper, api } = await page()
    const select = wrapper.get<HTMLSelectElement>('#settings-general select[name=close-button]')
    expect(select.findAll('option').map((option) => option.text())).toEqual(['In den Tray', 'Beenden'])
    expect(select.element.value).toBe('tray')
    await select.setValue('quit')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'closeButton', value: 'quit' })
    api.emit('settings.changed', { key: 'closeButton', value: 'tray' })
    await flushPromises()
    expect(select.element.value).toBe('tray')
  })

  it('ohne Tray: „In den Tray“ nicht wählbar, „Beenden“ gilt sichtbar, der Grund steht als Wort (app-rahmen/81)', async () => {
    const { wrapper } = await page({}, 'de', false)
    const select = wrapper.get<HTMLSelectElement>('select[name=close-button]')
    const options = select.findAll('option')
    expect(options[0]!.attributes('disabled')).toBeDefined()
    expect(select.element.value).toBe('quit')
    expect(wrapper.get('#settings-general').text()).toContain('Nicht verfügbar')
    expect(wrapper.get('#settings-general').text()).toContain('keinen Statusbereich')
  })

  it('kommt das Symbol später (Linux, DBus), wird „In den Tray“ wählbar und gilt wieder (app-rahmen/81)', async () => {
    const { wrapper, api } = await page({}, 'de', false)
    const select = wrapper.get<HTMLSelectElement>('select[name=close-button]')
    expect(select.element.value).toBe('quit')
    api.emit('app.trayAvailableChanged', true)
    await flushPromises()
    expect(select.findAll('option')[0]!.attributes('disabled')).toBeUndefined()
    expect(select.element.value).toBe('tray')
    expect(wrapper.get('#settings-general').text()).not.toContain('Nicht verfügbar')
  })

  it('ohne Tray: der Grund beschreibt die Auswahl (aria-describedby), steht aber nicht in ihrem Namen', async () => {
    const { wrapper } = await page({}, 'de', false)
    const select = wrapper.get<HTMLSelectElement>('select[name=close-button]')
    const status = wrapper.get('#settings-general [role=status]')
    expect(select.element.closest('label')!.contains(status.element)).toBe(false)
    expect(status.attributes('id')).toBeTruthy()
    expect(select.attributes('aria-describedby')).toBe(status.attributes('id'))
  })

  it('ohne Tray, Englisch', async () => {
    const { wrapper } = await page({}, 'en', false)
    expect(wrapper.get('#settings-general').text()).toContain('Not available')
  })

  it('Englisch aus dem Katalog', async () => {
    const { wrapper } = await page({ closeButton: 'quit' }, 'en')
    const select = wrapper.get<HTMLSelectElement>('select[name=close-button]')
    expect(select.findAll('option').map((option) => option.text())).toEqual(['To the tray', 'Quit'])
    expect(select.element.value).toBe('quit')
  })
})

describe('Seite Einstellungen: Dokumente', () => {
  it('Lesedarstellung mit denselben Feldern wie der Dialog „Aa“ und „Zurücksetzen“', async () => {
    const { wrapper, api } = await page({ markdownReader: { ...readerDefaults(), theme: 'paper' } })
    const documents = wrapper.get('#settings-documents')
    expect(documents.get<HTMLSelectElement>('select[name=theme]').element.value).toBe('paper')
    await documents.get('select[name=font]').setValue('serif')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'markdownReader',
      value: { ...readerDefaults(), theme: 'paper', font: 'serif' }
    })
    await documents.get('select[name=markdown-mode]').setValue('split')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownMode', value: 'split' })
    await documents.get('button.reset').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownReader', value: readerDefaults() })
  })

  it('Aufbewahrung der Lokalen Historie: dieselben Grenzen, „Grenzen anwenden“, folgt einer Änderung von außen', async () => {
    const { wrapper, api } = await page()
    const form = wrapper.get('#settings-documents form.retention')
    const days = form.get<HTMLInputElement>('input[max="3650"]')
    expect(days.attributes('min')).toBe('1')
    expect(form.find('input[max="500"]').exists()).toBe(true)
    expect(form.find('input[max="4096"]').exists()).toBe(true)
    expect(form.text()).not.toContain('Die Grenzen gelten')
    api.emit('settings.changed', { key: 'markdownHistory', value: { enabled: true, days: 12, perFile: 50, mib: 250 } })
    await flushPromises()
    expect(days.element.value).toBe('12')
    await days.setValue('40')
    await form.trigger('submit')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'markdownHistory',
      value: { enabled: true, days: 40, perFile: 50, mib: 250 }
    })
  })

  it('Freigaben externer Bilder: Hosts des geöffneten Ordners mit Zustand als Wort; „Entfernen“, der letzte nimmt den Ordner heraus', async () => {
    const other = { '/anderer/ordner': { 'fremd.example.org': 'allow' as const } }
    const { wrapper, api } = await page({
      markdownImageAccess: { ...other, [folder]: { 'b.example.org': 'block', 'a.example.org': 'allow' } }
    })
    const rows = () => wrapper.findAll('.image-grants li')
    expect(rows().map((row) => [row.get('.host').text(), row.get('.decision').text()])).toEqual([
      ['a.example.org', 'Erlaubt'],
      ['b.example.org', 'Blockiert']
    ])
    expect(rows()[0]!.get('button').attributes('aria-label')).toBe('Freigabe für a.example.org entfernen')
    await rows()[0]!.get('button').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'markdownImageAccess',
      value: { ...other, [folder]: { 'b.example.org': 'block' } }
    })
    await rows()[0]!.get('button').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownImageAccess', value: other })
    expect(wrapper.find('.image-grants').exists()).toBe(false)
    expect(wrapper.get('#settings-documents .settings-empty').text()).toBe('Keine Freigaben')
  })
})
