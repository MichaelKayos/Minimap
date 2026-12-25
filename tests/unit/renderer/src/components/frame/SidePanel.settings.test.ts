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
const groups = (wrapper: Panel) => outline(wrapper).findAll('button[data-group]')
const subs = (wrapper: Panel) => outline(wrapper).findAll('button[data-section]')
const marked = (wrapper: Panel) =>
  outline(wrapper)
    .findAll('button[aria-current]')
    .map((button) => [button.text(), button.attributes('aria-current')])

describe('Seitenleiste auf der Seite Einstellungen (app-rahmen/84, Entscheidungen 3 und 7)', () => {
  it('zeigt statt des gewählten Bereichs die Kopfzeile „Einstellungen“, den Filter und die Gruppen', async () => {
    const wrapper = await panel()
    expect(outline(wrapper).isVisible()).toBe(true)
    expect(wrapper.get('#sidebar-panel-workspace').isVisible()).toBe(false)
    expect(wrapper.get('#sidebar-panel-sessions').isVisible()).toBe(false)
    expect(outline(wrapper).attributes('aria-labelledby')).toBe('sidebar-heading-name-settings')
    const heading = outline(wrapper).get('.sidebar-heading')
    expect(heading.get('h2').text()).toBe('Einstellungen')
    expect(heading.findAll('button')).toHaveLength(0)
    expect(outline(wrapper).get('nav').attributes('aria-label')).toBe('Einstellungen')
    expect(outline(wrapper).get('input.settings-filter').attributes('placeholder')).toBe('Einstellungen filtern')
    expect(groups(wrapper).map((button) => button.text())).toEqual([
      'Allgemein',
      'Dokumente',
      'Ordner',
      'Anbieter',
      'Inbox',
      'Entscheidungen',
      'Autopilot',
      'Workflow',
      'Erweiterungen',
      'MCP-Server'
    ])
  })

  it('der gezeigte Abschnitt trägt aria-current="page"; Gruppen ohne Unterpunkte selbst', async () => {
    const wrapper = await panel()
    expect(marked(wrapper)).toEqual([['Allgemein', 'page']])
    expect(subs(wrapper)).toHaveLength(0)
    useSettingsPageStore().open('mcp-server')
    await flushPromises()
    expect(marked(wrapper)).toEqual([['MCP-Server', 'page']])
  })

  it('die Gruppe des gezeigten Abschnitts klappt ihre Unterpunkte auf; ein Klick auf die Gruppe zeigt den ersten', async () => {
    const wrapper = await panel()
    const providers = groups(wrapper)[3]!
    expect(providers.attributes('aria-expanded')).toBe('false')
    await providers.trigger('click')
    await flushPromises()
    expect(useSettingsPageStore().section).toBe('providers')
    expect(groups(wrapper)[3]!.attributes('aria-expanded')).toBe('true')
    expect(subs(wrapper).map((button) => button.text())).toEqual([
      'Vorgaben',
      'Konten',
      'Verbindungen und Diagnose',
      'Aufruf',
      'Ollama'
    ])
    expect(marked(wrapper)).toEqual([['Vorgaben', 'page']])
    await subs(wrapper)[2]!.trigger('click')
    await flushPromises()
    expect(useSettingsPageStore().section).toBe('connections')
    expect(marked(wrapper)).toEqual([['Verbindungen und Diagnose', 'page']])
  })

  it('der Wechsel ist kein neuer Schritt für Zurück und Vor', async () => {
    const wrapper = await panel()
    const view = useViewStore()
    const before = view.view
    await groups(wrapper)[1]!.trigger('click')
    await flushPromises()
    expect(useSettingsPageStore().section).toBe('documents')
    expect(view.view).toBe(before)
  })

  it('Tastatur: jeder Eintrag ist ein eigener Tab-Stopp; der Fokus aus dem Ribbon landet auf dem gezeigten', async () => {
    const wrapper = await panel()
    useSettingsPageStore().open('inbox-communication')
    await flushPromises()
    for (const button of outline(wrapper).findAll('nav button')) expect(button.attributes('tabindex')).toBeUndefined()
    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement?.textContent?.trim()).toBe('Kommunikation')
  })

  it('Filter: Treffer statt der Gruppen; Pfeile wandern, oben zurück ins Feld; Esc leert erst den Filter', async () => {
    const wrapper = await panel()
    const filter = outline(wrapper).get<HTMLInputElement>('input.settings-filter')
    await filter.setValue('anbieter')
    expect(groups(wrapper)).toHaveLength(0)
    const hits = () => outline(wrapper).findAll('button.hit')
    expect(hits().length).toBeGreaterThan(1)
    ;(filter.element as HTMLElement).focus()
    await filter.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(hits()[0]!.element)
    await hits()[0]!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(hits()[1]!.element)
    await hits()[1]!.trigger('keydown', { key: 'ArrowUp' })
    await hits()[0]!.trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(filter.element)
    await filter.trigger('keydown', { key: 'Escape' })
    expect(useSettingsPageStore().query).toBe('')
    expect(groups(wrapper)).toHaveLength(10)
  })

  it('ein Treffer öffnet Abschnitt und Zeile; danach ist der Filter leer', async () => {
    const wrapper = await panel()
    await outline(wrapper).get('input.settings-filter').setValue('port')
    const hit = outline(wrapper)
      .findAll('button.hit')
      .find((button) => button.text().includes('MCP-Server'))!
    await hit.trigger('click')
    expect(useSettingsPageStore().section).toBe('mcp-server')
    expect(useSettingsPageStore().target).toEqual({ setting: 'mcp-port' })
    expect(useSettingsPageStore().query).toBe('')
  })

  it('ein Treffer nennt „Gruppe › Abschnitt“: die zwei „Verbindungen und Diagnose“ sind zu unterscheiden', async () => {
    const wrapper = await panel()
    await outline(wrapper).get('input.settings-filter').setValue('verbindungen')
    const sections = outline(wrapper)
      .findAll('button.hit .hit-section')
      .map((one) => one.text())
    expect(sections).toContain('Anbieter › Verbindungen und Diagnose')
    expect(sections).toContain('Inbox › Verbindungen und Diagnose')
  })

  it('Strg+, mit sichtbarer Gliederung: der Filter der Seitenleiste nimmt den Fokus, einmal', async () => {
    const wrapper = await panel()
    useSettingsPageStore().requestFilter()
    await flushPromises()
    expect(document.activeElement).toBe(outline(wrapper).get('input.settings-filter').element)
    expect(useSettingsPageStore().filterFocus).toBe(false)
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
    expect(groups(wrapper).map((button) => button.text())).toEqual([
      'General',
      'Documents',
      'Folder',
      'Providers',
      'Inbox',
      'Decisions',
      'Autopilot',
      'Workflow',
      'Extensions',
      'MCP servers'
    ])
  })
})
