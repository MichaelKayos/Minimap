import { afterEach, describe, expect, it } from 'vitest'
import { h, type VNode } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import SettingsRow from '@src/renderer/src/components/settings/SettingsRow.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function row(
  props: Record<string, unknown>,
  control: () => VNode | VNode[] = () => h('input', { type: 'checkbox' }),
  language: 'de' | 'en' = 'de'
) {
  const { wrapper } = mountWithApp(SettingsRow, {
    props: { label: 'Automatisch speichern', setting: 'auto-save', ...props } as never,
    slots: { default: control },
    language
  })
  mounted = wrapper
  return wrapper
}

describe('SettingsRow: die Zeile der Seite Einstellungen (app-rahmen/84, Entscheidungen 2 und 16)', () => {
  it('Beschriftung links, Bedienelement rechts; mit einem Bedienelement ein label mit der Kennung des Filters', () => {
    const wrapper = row({})
    const root = wrapper.get('label.settings-row')
    expect(root.attributes('data-setting')).toBe('auto-save')
    expect(root.get('.settings-row-label').text()).toBe('Automatisch speichern')
    expect(root.find('.settings-row-control input[type=checkbox]').exists()).toBe(true)
    expect(root.find('.settings-row-scope').exists()).toBe(false)
  })

  it('mit mehreren Bedienelementen eine Gruppe, benannt nach der Beschriftung', () => {
    const wrapper = row({ group: true, label: 'Ribbon', setting: 'ribbon' }, () => [h('button'), h('button')])
    const root = wrapper.get('div.settings-row')
    expect(root.attributes('role')).toBe('group')
    const name = root.get(`#${root.attributes('aria-labelledby')}`)
    expect(name.text()).toBe('Ribbon')
  })

  it('die Geltung als Wort unter der Beschriftung, deutsch und englisch', () => {
    expect(row({ scope: 'folder' }).get('.settings-row-scope').text()).toBe('Dieser Ordner')
    mounted?.unmount()
    expect(row({ scope: 'all' }, undefined, 'en').get('.settings-row-scope').text()).toBe('All folders')
  })
})
