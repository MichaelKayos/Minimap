import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { mergeSlots } from '@src/renderer/src/frame/plugin-slots'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { sectionHull } from '@src/renderer/src/stores/user-extension-parts'
import SettingsExtensions from '@src/renderer/src/components/extensions/SettingsExtensions.vue'
import type { ExtensionEntry } from '@src/renderer/src/extensions/extension-view'

const entries: ExtensionEntry[] = [
  {
    id: 'kosten',
    name: { en: 'Costs', de: 'Kosten' },
    origin: 'core',
    state: { kind: 'on' },
    parts: 'main',
    settings: [
      { key: 'budget', label: { en: 'Budget' }, kind: 'number', value: 200, min: 0 },
      {
        key: 'currency',
        label: { en: 'Currency', de: 'Währung' },
        kind: 'choice',
        value: 'eur',
        options: [
          { value: 'eur', label: { en: 'Euro' } },
          { value: 'usd', label: { en: 'US dollar', de: 'US-Dollar' } }
        ]
      }
    ]
  },
  { id: 'kaputt', name: { en: 'Broken' }, origin: 'core', state: { kind: 'failed', reason: 'crashed' }, parts: 'main' },
  { id: 'wache', name: { en: 'Guard' }, origin: 'core', state: { kind: 'on' }, parts: 'main', intercepts: true }
]

function list(props: Partial<InstanceType<typeof SettingsExtensions>['$props']> = { origins: ['core'] }) {
  return mountWithApp(SettingsExtensions, { props: { entries, ...props } }).wrapper
}

describe('Liste der Erweiterungen (erweiterungen/06, 07)', () => {
  it('ruhige Summenzeile bei Fehlschlägen, „fehlgeschlagen“ als einziges Wort in Rot', () => {
    const wrapper = list()
    expect(wrapper.get('.summary').text()).toBe('1 fehlgeschlagen')
    expect(wrapper.get('.summary').attributes('role')).toBe('status')
    expect(wrapper.get('[data-extension="kaputt"] .state').text()).toBe('fehlgeschlagen · abgestürzt')
    expect(wrapper.findAll('.state.failed')).toHaveLength(1)
    wrapper.unmount()
  })

  it('wer in Workflows eingreift, trägt das Wort neben der Kennung (architecture/136)', () => {
    const wrapper = list()
    expect(wrapper.get('[data-extension="wache"] .meta').text()).toBe('wache · greift in Workflows ein')
    expect(wrapper.get('[data-extension="kosten"] .meta').text()).toBe('kosten')
    wrapper.unmount()
  })

  it('„Einstellungen“ klappt die Felder aus dem Schema auf; eine Änderung geht mit Schlüssel und Wert nach oben', async () => {
    const wrapper = list()
    const open = wrapper.get('[data-extension="kosten"] button[aria-expanded]')
    expect(open.attributes('aria-expanded')).toBe('false')
    expect(open.attributes('aria-label')).toBe('Einstellungen von Kosten')
    await open.trigger('click')
    expect(open.attributes('aria-expanded')).toBe('true')
    expect(open.attributes('aria-controls')).toBe(wrapper.get('.extension-settings-block').attributes('id'))
    // Beschriftungen ohne Deutsch stehen mit lang="en" (Q19).
    expect(wrapper.get('.extension-settings label span').attributes('lang')).toBe('en')
    await wrapper.get('input[name="kosten.budget"]').setValue('150')
    await wrapper.get('select[name="kosten.currency"]').setValue('usd')
    expect(wrapper.emitted('setting')).toEqual([
      ['kosten', 'budget', 150],
      ['kosten', 'currency', 'usd']
    ])
    await open.trigger('click')
    expect(wrapper.find('.extension-settings').exists()).toBe(false)
    wrapper.unmount()
  })

  it('ohne `origins` je Ort ein Abschnitt, leere mit „Keine Erweiterungen“; kein fester Block „Entwicklung“ (erweiterungen/32)', () => {
    const all = list({})
    expect(all.findAll('h3').map((heading) => heading.text())).toEqual([
      'Eingebaut',
      'Für alle Ordner',
      'Aus diesem Ordner'
    ])
    expect(all.findAll('.settings-empty').map((empty) => empty.text())).toEqual([
      'Keine Erweiterungen',
      'Keine Erweiterungen'
    ])
    expect(all.find('[data-origin="developer"]').exists()).toBe(false)
    all.unmount()
  })

  it('aus diesem Ordner: „Vertrauen…“ fragt, solange welche warten, sonst „Vertrauen zurücknehmen“; im abgesicherten Start keins', async () => {
    const folder = (state: ExtensionEntry['state']): ExtensionEntry[] => [
      { id: 'vorlagen', name: { en: 'Templates' }, origin: 'folder', state, parts: 'files' }
    ]
    const waiting = list({ entries: folder({ kind: 'untrusted' }) })
    const ask = waiting.get('[data-origin="folder"] .section-head button')
    expect(ask.text()).toBe('Vertrauen…')
    expect(ask.attributes('aria-haspopup')).toBe('dialog')
    await ask.trigger('click')
    expect(waiting.emitted('trust')).toHaveLength(1)
    waiting.unmount()
    const trusted = list({ entries: folder({ kind: 'on' }) })
    const revoke = trusted.get('[data-origin="folder"] .section-head button')
    expect(revoke.text()).toBe('Vertrauen zurücknehmen')
    expect(revoke.attributes('aria-haspopup')).toBeUndefined()
    await revoke.trigger('click')
    expect(trusted.emitted('revokeTrust')).toHaveLength(1)
    trusted.unmount()
    const safe = list({ entries: folder({ kind: 'safe-mode' }), safeMode: true })
    expect(safe.find('.section-head button').exists()).toBe(false)
    expect(safe.get('.safe-mode').text()).toContain('Abgesicherter Start')
    safe.unmount()
  })
})

describe('Eigener Abschnitt in den Einstellungen (erweiterungen/29)', () => {
  const Abschnitt = defineComponent({
    props: { context: { type: Object, default: undefined } },
    setup: (props) => () => h('p', { class: 'eigener-abschnitt' }, props.context ? 'mit Kontext' : 'ohne')
  })
  const inbox: ExtensionEntry = {
    id: 'inbox',
    name: { en: 'Inbox' },
    origin: 'core',
    state: { kind: 'on' },
    parts: 'renderer',
    settings: [{ key: 'leise', label: { en: 'Quiet' }, kind: 'boolean', value: false }]
  }
  const withSection = (section: object) => {
    const { wrapper } = mountWithApp(SettingsExtensions, { props: { entries: [inbox], origins: ['core'] } })
    usePluginSlotsStore().parts = [
      { id: 'inbox', slots: { ...mergeSlots([]), settingsSections: { inbox: section } }, capabilities: {} }
    ]
    return wrapper
  }

  it('steht unter den Feldern aus dem Schema und lädt erst beim Aufklappen, mit dem Kontextobjekt', async () => {
    const load = vi.fn(async () => ({ impl: Abschnitt, context: { api: {} } }))
    const wrapper = withSection(sectionHull(load))
    await flushPromises()
    expect(load).not.toHaveBeenCalled()
    await wrapper.get('[data-extension="inbox"] button[aria-expanded]').trigger('click')
    await flushPromises()
    expect(load).toHaveBeenCalledOnce()
    const block = wrapper.get('.extension-settings-block')
    expect(block.element.firstElementChild?.classList.contains('extension-settings')).toBe(true)
    expect(block.get('.eigener-abschnitt').text()).toBe('mit Kontext')
    wrapper.unmount()
  })

  it('`expand` klappt die Zeile auf und setzt den Fokus in ihren Abschnitt (Befehl „Neue Erweiterung…“, erweiterungen/32)', async () => {
    const Feld = defineComponent({ setup: () => () => h('input', { name: 'im-abschnitt' }) })
    const { wrapper } = mountWithApp(SettingsExtensions, {
      props: { entries: [inbox], origins: ['core'] },
      attach: true
    })
    usePluginSlotsStore().parts = [
      { id: 'inbox', slots: { ...mergeSlots([]), settingsSections: { inbox: Feld } }, capabilities: {} }
    ]
    await wrapper.setProps({ expand: { id: 'inbox' } })
    await vi.waitFor(() => expect(document.activeElement?.getAttribute('name')).toBe('im-abschnitt'))
    expect(wrapper.get('[data-extension="inbox"] button[aria-expanded]').attributes('aria-expanded')).toBe('true')
    wrapper.unmount()
  })

  it('der Knopf steht auch ohne Felder: angekündigt im Manifest oder mit laufendem Abschnitt; lädt er nicht, ein Wort', async () => {
    // Ohne Felder heißt ohne `settings` (exactOptionalPropertyTypes: nicht `undefined`).
    const { settings: _settings, ...withoutSettings } = inbox
    const announced = mountWithApp(SettingsExtensions, {
      props: { entries: [{ ...withoutSettings, id: 'fremd', section: true }], origins: ['core'] }
    }).wrapper
    expect(announced.find('[data-extension="fremd"] button[aria-expanded]').exists()).toBe(true)
    announced.unmount()
    const failing = withSection(sectionHull(async () => ({ reason: 'load-failed' })))
    await failing.setProps({ entries: [withoutSettings] })
    await failing.get('[data-extension="inbox"] button[aria-expanded]').trigger('click')
    await flushPromises()
    expect(failing.get('.extension-section-state').attributes('role')).toBe('status')
    failing.unmount()
  })
})

describe('Vergebene Endungen in der Liste (erweiterungen/24)', () => {
  it('eine Nutzer-Erweiterung, deren Endung eine frühere zeigt, steht als „an · .count vergeben“', () => {
    const later: ExtensionEntry = {
      id: 'zweite',
      name: { en: 'Second' },
      origin: 'folder',
      state: { kind: 'on' },
      parts: 'renderer',
      endingsTaken: ['.count']
    }
    const wrapper = mountWithApp(SettingsExtensions, { props: { entries: [later], origins: ['folder'] } }).wrapper
    expect(wrapper.get('[data-extension="zweite"] .state').text()).toBe('an · .count vergeben')
    expect(wrapper.findAll('.state.failed')).toHaveLength(0)
    wrapper.unmount()
  })
})
