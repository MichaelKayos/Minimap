import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import SettingsExtensionsGroup from '@src/renderer/src/components/settings/SettingsExtensionsGroup.vue'
import { useExtensionTrustStore } from '@src/renderer/src/stores/extension-trust'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { settingDefaults, type SettingValues } from '@src/shared/settings'

async function group(values: Partial<SettingValues> = {}, language: 'de' | 'en' = 'de') {
  const mounted = mountWithApp(SettingsExtensionsGroup, {
    language,
    api: { settings: { all: () => Promise.resolve({ ...settingDefaults(), ...values }) } }
  })
  useSettingsStore().follow()
  await flushPromises()
  return mounted
}

const row = (wrapper: Awaited<ReturnType<typeof group>>['wrapper']) => wrapper.get('[data-extension="system-monitor"]')

describe('Einstellungen › Erweiterungen (erweiterungen/07, Abnahme 06)', () => {
  it('zeigt die Kern-Erweiterungen mit Schalter, Namen, Kennung und Status als Wort, dazu die festen Kernteile', async () => {
    const { wrapper } = await group()
    // Seit dem Lader (10) alle drei Orte (Q16); „Entwicklung“ ist seit 32 der Abschnitt der Erweiterungs-Entwicklung.
    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual([
      'Eingebaut',
      'Für alle Ordner',
      'Aus diesem Ordner'
    ])
    expect(row(wrapper).get('.name').text()).toBe('Systemmonitor')
    expect(row(wrapper).get('.meta').text()).toBe('system-monitor')
    expect(row(wrapper).get('.state').text()).toBe('an')
    expect(row(wrapper).get<HTMLInputElement>('input[name="extension-system-monitor"]').element.checked).toBe(true)
    expect(wrapper.get('.fixed').text()).toBe(
      'Immer anSessions · Terminal · Dateien · Feature Backlog · Fenster · Einrichtung'
    )
    // Ohne Fehlschlag keine Summenzeile; die Erweiterungs-Entwicklung steht frisch als „aus“, ohne Abschnitt (32).
    expect(wrapper.find('.summary').exists()).toBe(false)
    expect(wrapper.find('[data-origin="developer"] .folder').exists()).toBe(false)
    expect(wrapper.get('[data-extension="extension-development"] .state').text()).toBe('aus')
    wrapper.unmount()
  })

  it('Git steht fest, ohne Schalter, auch mit gespeichertem „aus“ (architecture/130)', async () => {
    const { wrapper } = await group({ pluginSwitches: { git: 'off' } })
    const git = wrapper.get('[data-extension="git"]')
    expect(git.get('.name').text()).toBe('Git')
    expect(git.get('.state').text()).toBe('fest')
    expect(git.attributes('data-state')).toBe('fixed')
    expect(git.find('input').exists()).toBe(false)
    // Die Worktrees nutzen Git und laufen.
    expect(wrapper.get('[data-extension="worktrees"] .state').text()).toBe('an')
    wrapper.unmount()
  })

  it('der Schalter schaltet ohne Neustart aus und wieder an: gemerkt in pluginSwitches, Status folgt', async () => {
    const { wrapper, api } = await group()
    const box = row(wrapper).get('input[name="extension-system-monitor"]')
    await box.setValue(false)
    expect(api.app.switchPlugin).toHaveBeenLastCalledWith({ id: 'system-monitor', action: 'disable' })
    expect(row(wrapper).get('.state').text()).toBe('aus')
    expect(row(wrapper).attributes('data-state')).toBe('off')
    await box.setValue(true)
    expect(api.app.switchPlugin).toHaveBeenLastCalledWith({ id: 'system-monitor', action: 'enable' })
    expect(row(wrapper).get('.state').text()).toBe('an')
    wrapper.unmount()
  })

  it('liest den gemerkten Zustand nach einem Neustart und folgt einer Änderung aus einem anderen Fenster', async () => {
    const { wrapper, api } = await group({ pluginSwitches: { 'system-monitor': 'off' } })
    expect(row(wrapper).get<HTMLInputElement>('input').element.checked).toBe(false)
    expect(row(wrapper).get('.state').text()).toBe('aus')
    api.emit('settings.changed', { key: 'pluginSwitches', value: { 'system-monitor': 'on' } })
    await flushPromises()
    expect(row(wrapper).get('.state').text()).toBe('an')
    wrapper.unmount()
  })

  it('Englisch aus dem Katalog; der Schalter nennt seinen Status (aria-describedby)', async () => {
    const { wrapper } = await group({ pluginSwitches: { 'system-monitor': 'off' } }, 'en')
    expect(wrapper.get('h3').text()).toBe('Built in')
    expect(row(wrapper).get('.name').text()).toBe('System monitor')
    const state = row(wrapper).get('.state')
    expect(state.text()).toBe('off')
    expect(row(wrapper).get('input').attributes('aria-describedby')).toBe(state.attributes('id'))
    expect(wrapper.get('.fixed').text()).toContain('Always on')
    wrapper.unmount()
  })

  it('Canvas aus, ein Fenster bricht bei Ungespeichertem ab: Sie bleibt an, der Schalter springt zurück (erweiterungen/08)', async () => {
    const { wrapper, api } = await group()
    api.answer(contract.app.switchPlugin, () => false)
    const canvas = wrapper.get('[data-extension="canvas"]')
    await canvas.get('input').setValue(false)
    await flushPromises()
    expect(api.app.switchPlugin).toHaveBeenCalledWith({ id: 'canvas', action: 'disable' })
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(canvas.get<HTMLInputElement>('input').element.checked).toBe(true)
    expect(canvas.get('.state').text()).toBe('an')
    wrapper.unmount()
  })

  it('Nutzer-Erweiterungen stehen unter ihrem Ort, Fehlschläge mit Grund als Wort, aus dem Ordner nicht vertraut (10)', async () => {
    const manifest = (id: string) => ({ id, name: id, version: '1.0.0', minAppVersion: '0.1.0', messages: { en: {} } })
    const api = createFakeApi()
    api.answer(contract.userExtensions.list, () => [
      { id: 'zaehler', place: 'user', state: { kind: 'ready' }, manifest: manifest('zaehler') },
      { id: 'inbox', place: 'user', state: { kind: 'failed', reason: 'reserved-id' } },
      { id: 'team', place: 'folder', state: { kind: 'untrusted' }, manifest: manifest('team') }
    ])
    const { wrapper } = mountWithApp(SettingsExtensionsGroup, { api })
    await flushPromises()
    const inSection = (origin: string) =>
      wrapper.findAll(`[data-origin="${origin}"] [data-extension]`).map((one) => one.get('.state').text())
    expect(inSection('user')).toEqual(['fehlgeschlagen · Kennung vergeben', 'an'])
    expect(inSection('folder')).toEqual(['nicht vertraut'])
    expect(wrapper.get('.summary').text()).toBe('1 fehlgeschlagen')
    wrapper.unmount()
  })

  it('„Vertrauen…“ stellt die Frage, „Vertrauen zurücknehmen“ nimmt es für den Ordner zurück (11)', async () => {
    const manifest = (id: string) => ({ id, name: id, version: '1.0.0', minAppVersion: '0.1.0', messages: { en: {} } })
    const api = createFakeApi()
    let state: { kind: 'ready' | 'untrusted' } = { kind: 'untrusted' }
    api.answer(contract.userExtensions.list, () => [
      { id: 'team', place: 'folder', state, manifest: manifest('team'), hash: 'a'.repeat(64) }
    ])
    api.answer(contract.userExtensions.revokeTrust, () => ({ saved: true }))
    const { wrapper } = mountWithApp(SettingsExtensionsGroup, { api })
    await flushPromises()
    const button = () => wrapper.get('[data-origin="folder"] .section-head button')
    expect(button().text()).toBe('Vertrauen…')
    await button().trigger('click')
    expect(useExtensionTrustStore().asking).toBe(true)
    state = { kind: 'ready' }
    await useUserExtensionsStore().load()
    expect(button().text()).toBe('Vertrauen zurücknehmen')
    // Vorher gesagt: Das Fenster lädt neu (erweiterungen/96).
    const hint = wrapper.get('.revoke-hint')
    expect(hint.text()).toBe('Beim Zurücknehmen lädt das Fenster neu. Bei Ungespeichertem fragt Minimap vorher.')
    expect(button().attributes('aria-describedby')).toBe(hint.attributes('id'))
    state = { kind: 'untrusted' }
    await button().trigger('click')
    await flushPromises()
    expect(api.userExtensions.revokeTrust).toHaveBeenCalledOnce()
    // „nicht vertraut“ zeigt erst das neu geladene Fenster; bis dahin liefe geladener Code (erweiterungen/96).
    expect(button().text()).toBe('Vertrauen zurücknehmen')
    wrapper.unmount()
  })

  it('im abgesicherten Start: Zeile mit „Normal neu starten“, die App startet mit Erweiterungen neu (12, Q23)', async () => {
    const api = createFakeApi()
    api.answer(contract.userExtensions.mode, () => ({ safeMode: true, announce: false }))
    api.answer(contract.userExtensions.restart, () => undefined)
    const { wrapper } = mountWithApp(SettingsExtensionsGroup, { api })
    await flushPromises()
    expect(wrapper.get('.safe-mode').text()).toBe('Abgesicherter StartNormal neu starten')
    await wrapper.get('.safe-mode button').trigger('click')
    expect(api.userExtensions.restart).toHaveBeenCalledWith({ safeMode: false })
    wrapper.unmount()
  })
})
