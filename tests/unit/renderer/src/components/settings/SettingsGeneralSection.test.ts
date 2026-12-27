import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { settingDefaults, type SettingValues } from '@src/shared/settings'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import { placeArea } from '@src/renderer/src/frame/ribbon-order'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { reportError } from '@src/renderer/src/errors/report-error'
import SettingsGeneralSection from '@src/renderer/src/components/settings/SettingsGeneralSection.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function general(values: Partial<SettingValues> = {}, options: { language?: 'de' | 'en'; tray?: boolean } = {}) {
  const result = mountWithApp(SettingsGeneralSection, {
    language: options.language ?? 'de',
    attach: true,
    api: {
      app: { trayAvailable: () => Promise.resolve(options.tray ?? true) },
      settings: { all: () => Promise.resolve({ ...settingDefaults(), ...values }) },
      inboxExchange: { run: () => Promise.resolve({ state: 'templates', items: [] }) }
    }
  })
  mounted = result.wrapper
  useSettingsStore().follow()
  await vi.dynamicImportSettled()
  await flushPromises()
  return result
}

type Wrapper = Awaited<ReturnType<typeof general>>['wrapper']
const closeSelect = (wrapper: Wrapper) => wrapper.get<HTMLSelectElement>('select[name=close-button]')
const ribbonRows = (wrapper: Wrapper): RibbonArea[] =>
  wrapper
    .findAll('[data-setting^="ribbon-"]')
    .map((row) => row.attributes('data-setting')!.slice('ribbon-'.length) as RibbonArea)

describe('Einstellungen › Allgemein: Sprache, Fenster schließen, Automatisch speichern (app-rahmen/85)', () => {
  it('Sprache geht über den Hauptprozess (setLanguage), nicht über settings.set, und folgt der Wahl im Menü', async () => {
    const { wrapper, api } = await general()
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

  it('Automatisch speichern setzt autoSave sofort und folgt dem Menü', async () => {
    const { wrapper, api } = await general({ autoSave: true })
    const box = wrapper.get<HTMLInputElement>('input[name=auto-save]')
    expect(box.element.checked).toBe(true)
    await box.setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'autoSave', value: false })
    api.emit('settings.changed', { key: 'autoSave', value: true })
    await flushPromises()
    expect(box.element.checked).toBe(true)
  })

  it('Fenster schließen: „In den Tray“ als Vorgabe, setzt closeButton sofort und folgt einem anderen Fenster', async () => {
    const { wrapper, api } = await general()
    const select = closeSelect(wrapper)
    expect(select.attributes('aria-label')).toBe('Fenster schließen')
    expect(select.findAll('option').map((option) => option.text())).toEqual(['In den Tray', 'App beenden'])
    expect(select.element.value).toBe('tray')
    expect(wrapper.text()).not.toContain('Kein Tray')
    await select.setValue('quit')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'closeButton', value: 'quit' })
    api.emit('settings.changed', { key: 'closeButton', value: 'tray' })
    await flushPromises()
    expect(select.element.value).toBe('tray')
  })

  it('ohne Tray: „In den Tray“ gesperrt, „App beenden“ gilt sichtbar, „Kein Tray“ beschreibt die Auswahl (app-rahmen/81)', async () => {
    const { wrapper } = await general({}, { tray: false })
    const select = closeSelect(wrapper)
    expect(select.findAll('option')[0]!.attributes('disabled')).toBeDefined()
    expect(select.element.value).toBe('quit')
    const state = wrapper.get('[data-setting="close-button"] [role=status]')
    expect(state.text()).toBe('Kein Tray')
    // Das Wort beschreibt die Auswahl, steht aber nicht in ihrem Namen.
    expect(select.attributes('aria-describedby')).toBe(state.attributes('id'))
    expect(select.attributes('aria-label')).toBe('Fenster schließen')
  })

  it('kommt das Symbol später (Linux, DBus), wird „In den Tray“ wählbar und gilt wieder (app-rahmen/81)', async () => {
    const { wrapper, api } = await general({}, { tray: false })
    api.emit('app.trayAvailableChanged', true)
    await flushPromises()
    const select = closeSelect(wrapper)
    expect(select.findAll('option')[0]!.attributes('disabled')).toBeUndefined()
    expect(select.element.value).toBe('tray')
    expect(select.attributes('aria-describedby')).toBeUndefined()
    expect(wrapper.text()).not.toContain('Kein Tray')
  })

  it('scheitert die Frage nach dem Tray, geht der Fehler ins Protokoll', async () => {
    const failure = new Error('Brücke weg')
    mounted = mountWithApp(SettingsGeneralSection, {
      api: {
        app: { trayAvailable: () => Promise.reject(failure) },
        inboxExchange: { run: () => Promise.resolve({ state: 'templates', items: [] }) }
      }
    }).wrapper
    await flushPromises()
    expect(reportError).toHaveBeenCalledWith('Tray prüfen', failure)
  })

  it('Englisch aus dem Katalog', async () => {
    const { wrapper } = await general({ closeButton: 'quit' }, { language: 'en', tray: false })
    expect(
      closeSelect(wrapper)
        .findAll('option')
        .map((option) => option.text())
    ).toEqual(['Hide in tray', 'Quit the app'])
    expect(wrapper.get('[data-setting="close-button"] [role=status]').text()).toBe('No tray')
    expect(wrapper.get('[data-setting="ribbon"]').text()).toBe('Ribbon')
  })
})

describe('Einstellungen › Allgemein › Ribbon (app-rahmen/85, Entscheidung 10)', () => {
  it('zeigt die Bereiche in der Reihenfolge des Ribbons; der Haken blendet aus und ein', async () => {
    const { wrapper, api } = await general({ ribbonOrder: [registeredArea('studio').id], ribbonHidden: ['inbox'] })
    expect(ribbonRows(wrapper)[0]).toBe('studio')
    const inbox = wrapper.get<HTMLInputElement>('input[name="ribbon-inbox"]')
    expect(inbox.element.checked).toBe(false)
    expect(inbox.attributes('aria-label')).toBe('Inbox')
    await inbox.setValue(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: [] })
    await wrapper.get('input[name="ribbon-studio"]').setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: ['studio'] })
  })

  it('nach oben und nach unten setzen ribbonOrder wie das Ziehen im Ribbon (placeArea)', async () => {
    const { wrapper, api } = await general()
    const order = ribbonRows(wrapper)
    const [first, second] = order as [RibbonArea, RibbonArea]
    await wrapper.get(`[data-setting="ribbon-${second}"] button[data-move=up]`).trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'ribbonOrder',
      value: placeArea(order, order, second, 0)!
    })
    // Die Seite folgt sofort: Jetzt steht der zweite oben.
    const now = ribbonRows(wrapper)
    expect(now.slice(0, 2)).toEqual([second, first])
    await wrapper.get(`[data-setting="ribbon-${first}"] button[data-move=down]`).trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonOrder', value: placeArea(now, now, first, 3) })
    expect(ribbonRows(wrapper).slice(0, 3)).toEqual([second, now[2], first])
  })

  it('der erste kann nicht nach oben, der letzte nicht nach unten; die Pfeile sind benannt', async () => {
    const { wrapper } = await general()
    const rows = wrapper.findAll('[data-setting^="ribbon-"]')
    expect(rows[0]!.get('button[data-move=up]').attributes('disabled')).toBeDefined()
    expect(rows[0]!.get('button[data-move=down]').attributes('disabled')).toBeUndefined()
    expect(rows.at(-1)!.get('button[data-move=down]').attributes('disabled')).toBeDefined()
    expect(rows[0]!.get('button[data-move=up]').attributes('aria-label')).toMatch(/ nach oben$/)
  })

  it('ein ausgeblendeter Bereich sagt „Ausgeblendet“, hat gesperrte Pfeile und behält seinen Platz', async () => {
    const { wrapper, api } = await general({ ribbonHidden: ['workflows'] })
    const order = ribbonRows(wrapper)
    const hidden = wrapper.get('[data-setting="ribbon-workflows"]')
    expect(hidden.text()).toContain('Ausgeblendet')
    for (const button of hidden.findAll('button')) expect(button.attributes('disabled')).toBeDefined()
    // Der Bereich nach ihm geht nach oben an ihm vorbei; er selbst bleibt, wo er war.
    const after = order[order.indexOf('workflows') + 1]!
    await wrapper.get(`[data-setting="ribbon-${after}"] button[data-move=up]`).trigger('click')
    const visible: RibbonArea[] = order.filter((area) => area !== 'workflows')
    const stored = placeArea(order, visible, after, visible.indexOf(after) - 1)!
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonOrder', value: stored })
    // Nur der umgesetzte Bereich ändert seinen Platz; der ausgeblendete bleibt zwischen seinen Nachbarn.
    expect(stored.filter((area) => area !== after)).toEqual(order.filter((area) => area !== after))
    expect(hidden.text()).toContain('Ausgeblendet')
  })

  it('Bereiche einer Erweiterung, die nicht läuft, stehen nicht da', async () => {
    const { wrapper } = await general({ pluginSwitches: { inbox: 'off' } })
    expect(ribbonRows(wrapper)).not.toContain('inbox')
    expect(wrapper.find('[data-setting="ribbon-workspace"]').exists()).toBe(true)
  })

  it('nach dem Umsetzen bleibt der Fokus an der Zeile, am anderen Pfeil, wenn dieser gesperrt ist', async () => {
    const { wrapper, api } = await general()
    const order = ribbonRows(wrapper)
    const second = order[1]!
    await wrapper.get(`[data-setting="ribbon-${second}"] button[data-move=up]`).trigger('click')
    api.emit('settings.changed', { key: 'ribbonOrder', value: placeArea(order, order, second, 0)! })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get(`[data-setting="ribbon-${second}"] button[data-move=down]`).element)
  })
})

describe('Einstellungen › Allgemein › Austausch und globale Vorlagen (app-rahmen/85, Entscheidung 14)', () => {
  it('steht als Unterüberschrift mit „Alle Ordner“ und den Feldern des Austauschs', async () => {
    const { wrapper } = await general()
    const heading = wrapper.get('h2[data-setting="inbox-exchange"]')
    expect(heading.text()).toBe('Austausch und globale VorlagenAlle Ordner')
    expect(heading.get('.scope').text()).toBe('Alle Ordner')
    expect(wrapper.find('select[data-exchange]').exists()).toBe(true)
    expect(wrapper.findAll('h3')).toHaveLength(0)
  })

  it('ohne laufende Inbox fehlt der Unterabschnitt', async () => {
    const { wrapper } = await general({ pluginSwitches: { inbox: 'off' } })
    expect(wrapper.find('[data-setting="inbox-exchange"]').exists()).toBe(false)
    expect(wrapper.find('select[data-exchange]').exists()).toBe(false)
  })
})

describe('Einstellungen › Allgemein › Ribbon: Arbeitsstände (M15, 74)', () => {
  it('ein gemerktes „worktrees“ steht als Arbeitsstände an seiner Stelle; wieder eingeblendet bleibt kein Altwert', async () => {
    const { wrapper, api } = await general({
      ribbonOrder: ['worktrees', registeredArea('studio').id],
      ribbonHidden: ['worktrees']
    })
    expect(ribbonRows(wrapper)).toEqual([
      'workContexts',
      'studio',
      'workspace',
      'features',
      'inbox',
      'workflows',
      'whiteboards',
      'explorer',
      'pull-requests',
      'azure-devops',
      'projectMap',
      'monitor'
    ])
    const contexts = wrapper.get<HTMLInputElement>('input[name="ribbon-workContexts"]')
    expect(contexts.element.checked).toBe(false)
    await contexts.setValue(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: [] })
  })
})

describe('Einstellungen › Allgemein: Kontexthinweise (M15, D41)', () => {
  it('speichert nur eine aufsteigende Reihe zwischen 1 und 99 und zeigt sonst wieder den Wert', async () => {
    const { wrapper, api } = await general()
    const field = (index: number) => wrapper.get<HTMLInputElement>(`input[name="context-threshold-${index}"]`)
    expect([0, 1, 2].map((index) => field(index).element.value)).toEqual(['70', '85', '95'])
    expect(wrapper.get('[data-setting="context-hints"]').text()).toBe('Kontexthinweise')
    await field(0).setValue('60')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'contextThresholds', value: [60, 85, 95] })
    const calls = api.settings.set.mock.calls.length
    for (const value of ['96', '50', '100', '0', '72.5']) {
      await field(1).setValue(value)
      expect(field(1).element.value).toBe('85')
    }
    expect(api.settings.set).toHaveBeenCalledTimes(calls)
  })
})
