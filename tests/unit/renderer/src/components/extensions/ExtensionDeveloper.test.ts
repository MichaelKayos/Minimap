/**
 * Abschnitt „Entwicklung“ der Liste der Erweiterungen (erweiterungen/13, Abnahme 06): Schalter, Entwicklungsordner
 * mit „Wählen…“ (der Ordner einer Erweiterung), „Neu laden“ nur an der Erweiterung im Entwicklungsordner (Q36), und
 * „Neue Erweiterung…“ mit Kennung im Fenster eines Ordners, auch ohne gewählten Ordner.
 */
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import SettingsExtensions from '@src/renderer/src/components/extensions/SettingsExtensions.vue'
import type { ExtensionEntry } from '@src/renderer/src/extensions/extension-view'

const entries: ExtensionEntry[] = [
  { id: 'kosten', name: { en: 'Costs' }, origin: 'folder', state: { kind: 'on' }, parts: 'main', development: true },
  { id: 'team', name: { en: 'Team' }, origin: 'folder', state: { kind: 'on' }, parts: 'renderer' }
]

function list(props: Partial<InstanceType<typeof SettingsExtensions>['$props']> = {}) {
  return mountWithApp(SettingsExtensions, {
    props: { entries, origins: ['folder'], withDeveloper: true, ...props }
  }).wrapper
}

describe('Entwicklung (erweiterungen/13)', () => {
  it('aus: nur der Schalter, kein Ordner, kein „Neu laden“', async () => {
    const wrapper = list({ developer: false })
    expect(wrapper.find('[data-origin="developer"] .folder').exists()).toBe(false)
    expect(wrapper.findAll('[data-extension] .actions button')).toHaveLength(0)
    await wrapper.get('input[name="extensions-developer"]').setValue(true)
    expect(wrapper.emitted('update:developer')).toEqual([[true]])
    wrapper.unmount()
  })

  it('an: „Neu laden“ nur im Entwicklungsordner, ohne Ordner das Wort dafür', async () => {
    const wrapper = list({ developer: true })
    expect(wrapper.get('[data-origin="developer"] .path').text()).toBe('Kein Ordner gewählt')
    expect(wrapper.find('[data-extension="team"] .actions button').exists()).toBe(false)
    const reload = wrapper.get('[data-extension="kosten"] .actions button')
    expect(reload.attributes('aria-label')).toBe('Costs neu laden')
    await reload.trigger('click')
    expect(wrapper.emitted('reload')).toEqual([['kosten']])
    await wrapper.get('[data-origin="developer"] .folder button').trigger('click')
    expect(wrapper.emitted('chooseFolder')).toHaveLength(1)
    wrapper.unmount()
  })

  it('der Ordner ist der einer Erweiterung: ein leiser Hinweis sagt, dass nur sie ohne Frage lädt', () => {
    const wrapper = list({ developer: true, developerFolder: '/home/ada/code/kosten/.minimap/extensions/kosten' })
    expect(wrapper.get('[data-origin="developer"] .folder .field-hint').text()).toBe(
      'Nur die Erweiterung in diesem Ordner lädt ohne Vertrauensfrage.'
    )
    wrapper.unmount()
  })

  it('„Neue Erweiterung…“ im Fenster eines Ordners, auch ohne Entwicklungsordner; mit Kennung', async () => {
    const startPage = list({ developer: true, here: false })
    expect(startPage.get('[data-origin="developer"] .not-here').text()).toBe(
      'Neue Erweiterungen entstehen im Fenster eines Ordners.'
    )
    expect(startPage.find('input[name="extension-id"]').exists()).toBe(false)
    startPage.unmount()
    const off = list({ developer: false, here: true })
    expect(off.find('input[name="extension-id"]').exists()).toBe(false)
    off.unmount()
    const wrapper = list({ developer: true, here: true })
    const start = wrapper.get('.new-extension button')
    expect(start.attributes('disabled')).toBeDefined()
    await wrapper.get('input[name="extension-id"]').setValue('Kein Name')
    expect(start.attributes('disabled')).toBeDefined()
    await wrapper.get('input[name="extension-id"]').setValue('ticket-zaehler')
    expect(start.attributes('disabled')).toBeUndefined()
    await wrapper.get('form.new-extension').trigger('submit')
    expect(wrapper.emitted('newExtension')).toEqual([['ticket-zaehler']])
    wrapper.unmount()
  })
})
