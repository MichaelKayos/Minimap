import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { settingDefaults } from '@src/shared/settings'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const folder = '/projekte/demo'

async function panel(language: 'de' | 'en' = 'de') {
  const { wrapper } = mountWithApp(SidePanel, {
    props: { environmentName: 'demo', environmentPath: folder },
    language,
    attach: true,
    api: {
      settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { [folder]: 'workspace' } }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    stubs: { FileExplorer: true, SidebarResizer: true, SessionTree: true }
  })
  mounted = wrapper
  useSettingsStore().follow()
  await useViewStore().navigate([{ type: 'page', kind: 'settings' }])
  await flushPromises()
  return wrapper
}

type Panel = Awaited<ReturnType<typeof panel>>
const outline = (wrapper: Panel) => wrapper.get('#sidebar-panel-settings')
const rows = (wrapper: Panel) => outline(wrapper).findAll('li[data-key]')
const marked = (wrapper: Panel) =>
  rows(wrapper)
    .filter((row) => row.attributes('aria-current'))
    .map((row) => [row.attributes('data-key'), row.attributes('aria-current')])

describe('Seitenleiste auf der Seite Einstellungen (app-rahmen/75, Entscheidung 26)', () => {
  it('zeigt statt des gewählten Bereichs die Kopfzeile „Einstellungen“ ohne Aktionen und die Gliederung', async () => {
    const wrapper = await panel()
    expect(outline(wrapper).isVisible()).toBe(true)
    expect(wrapper.get('#sidebar-panel-workspace').isVisible()).toBe(false)
    expect(wrapper.get('#sidebar-panel-sessions').isVisible()).toBe(false)
    expect(outline(wrapper).attributes('aria-labelledby')).toBe('sidebar-heading-name-settings')
    const heading = outline(wrapper).get('.sidebar-heading')
    expect(heading.get('h2').text()).toBe('Einstellungen')
    expect(heading.findAll('button')).toHaveLength(0)
    expect(rows(wrapper).map((row) => row.text())).toEqual([
      'Allgemein',
      'Dokumente',
      'Anbieter',
      'Dieser Ordner',
      'Erweiterungen'
    ])
    expect(outline(wrapper).get('ul').attributes('aria-label')).toBe('Einstellungen')
  })

  it('die sichtbare Gruppe trägt aria-current="location" und folgt dem Rollen', async () => {
    const wrapper = await panel()
    expect(marked(wrapper)).toEqual([['general', 'location']])
    useSettingsPageStore().visible = 'folder'
    await flushPromises()
    expect(marked(wrapper)).toEqual([['folder', 'location']])
  })

  it('Klick und Enter auf einen Eintrag springen zur Gruppe, ohne neuen Schritt für Zurück und Vor', async () => {
    const wrapper = await panel()
    const view = useViewStore()
    const before = view.view
    const page = useSettingsPageStore()
    await rows(wrapper)[1]!.trigger('click')
    await flushPromises()
    expect(page.jump).toBe('documents')
    expect(page.visible).toBe('documents')
    expect(view.view).toBe(before)
    page.take()
    const last = rows(wrapper)[3]!
    ;(last.element as HTMLElement).focus()
    await last.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(page.jump).toBe('folder')
  })

  it('Tastatur: ein Tabstopp in der Gliederung, Pfeil runter wandert; der Fokus aus dem Ribbon landet dort', async () => {
    const wrapper = await panel()
    expect(rows(wrapper).map((row) => row.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1', '-1'])
    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement).toBe(rows(wrapper)[0]!.element)
    await rows(wrapper)[0]!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows(wrapper)[1]!.element)
  })

  it('nach Verlassen der Seite zeigt sie wieder den gewählten Bereich, der gemerkt blieb', async () => {
    const wrapper = await panel()
    await useViewStore().navigate([{ type: 'grid' }])
    await flushPromises()
    expect(outline(wrapper).isVisible()).toBe(false)
    expect(wrapper.get('#sidebar-panel-workspace').isVisible()).toBe(true)
    expect(wrapper.get('#sidebar-panel-sessions').isVisible()).toBe(true)
    expect(useSidebarStore().areaOf(folder)).toBe('workspace')
  })

  it('Englisch aus dem Katalog', async () => {
    const wrapper = await panel('en')
    expect(outline(wrapper).get('h2').text()).toBe('Settings')
    expect(rows(wrapper).map((row) => row.text())).toEqual([
      'General',
      'Documents',
      'Providers',
      'This folder',
      'Extensions'
    ])
  })
})
