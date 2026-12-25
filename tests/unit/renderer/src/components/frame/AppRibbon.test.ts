import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useDocumentFocusStore } from '@src/renderer/src/stores/document-focus'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { settingDefaults, type SettingValues } from '@src/shared/settings'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import { session } from '@tests/unit/builders'
import AppRibbon from '@src/renderer/src/components/frame/AppRibbon.vue'

const folder = '/projekte/demo'
let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Gemerkt ist das frühere „sessions“: Es gilt als Workspace, seit Sessions dort steht. */
async function ribbon(values: Partial<SettingValues> = { sidebarTabs: { [folder]: 'sessions' } }) {
  const choose = vi.fn<(area: RibbonArea) => Promise<void>>().mockResolvedValue(undefined)
  const { wrapper, api } = mountWithApp(AppRibbon, {
    props: { environmentPath: folder, choose },
    api: { settings: { all: () => Promise.resolve({ ...settingDefaults(), ...values }) } },
    attach: true
  })
  mounted = wrapper
  useSettingsStore().follow()
  await flushPromises()
  return { wrapper, api, choose }
}

type Wrapper = Awaited<ReturnType<typeof ribbon>>['wrapper']
const buttons = (wrapper: Wrapper) => wrapper.findAll('button')
const names = (wrapper: Wrapper) => buttons(wrapper).map((button) => button.attributes('aria-label'))

describe('AppRibbon: Bereiche, Einstellungen und Ein-/Ausklappen (app-rahmen/65)', () => {
  it('nav „Bereiche“ mit den Bereichen in der Reihenfolge der Spec, darunter Einstellungen und Ausklappen', async () => {
    const { wrapper } = await ribbon()
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Bereiche')
    expect(names(wrapper)).toEqual([
      'Workspace',
      'Feature Backlog',
      'Inbox',
      'Workflows',
      'Whiteboards',
      'Dateien',
      'Arbeitsstände',
      'Pull Requests',
      'Azure DevOps',
      'Studio',
      'Projektkarte',
      'Systemmonitor',
      'Import & Sync',
      'Einstellungen',
      'Leiste ausklappen'
    ])
    // Worktrees stehen als Gruppe unter Arbeitsstände, nicht als eigener Eintrag (M15, D46, 74).
    expect(wrapper.find('#ribbon-worktrees').exists()).toBe(false)
    // Einstellungen und Ausklappen stehen abgesetzt in einer eigenen Liste unten.
    expect(wrapper.findAll('ul')[1]!.findAll('button')).toHaveLength(3)
  })

  it('der gewählte Bereich trägt aria-current="true"; nur Dateien und Feature Backlog haben ein Kürzel', async () => {
    const { wrapper } = await ribbon()
    const all = buttons(wrapper)
    // Das gemerkte „sessions“ wählt den Workspace.
    expect(all.map((button) => button.attributes('aria-current'))).toEqual([
      'true',
      ...Array<undefined>(14).fill(undefined)
    ])
    // Strg+Umschalt+S bleibt unter „Gehe zu“, gehört aber zu keinem Knopf mehr.
    expect(wrapper.find('#ribbon-sessions').exists()).toBe(false)
    const keyed = all.filter((button) => button.attributes('aria-keyshortcuts'))
    expect(keyed.map((button) => button.attributes('aria-label'))).toEqual(['Feature Backlog', 'Dateien'])
    expect(wrapper.get('#ribbon-explorer').attributes('aria-keyshortcuts')).toBe('Control+Shift+E')
    expect(wrapper.get('#ribbon-explorer').attributes('title')).toMatch(/^Dateien \(.+\+E\)$/)
    expect(wrapper.get('#ribbon-inbox').attributes('title')).toBe('Inbox')
  })

  it('ohne gemerkten Bereich ist Workspace gewählt', async () => {
    const { wrapper } = await ribbon({})
    expect(wrapper.get('#ribbon-workspace').attributes('aria-current')).toBe('true')
  })

  it('eingeklappt nur Symbole, ausgeklappt mit Beschriftung; der Zustand bleibt über einen Neustart', async () => {
    const { wrapper, api } = await ribbon()
    expect(wrapper.get('nav').classes()).not.toContain('open')
    expect(wrapper.findAll('.label')).toHaveLength(0)
    const toggle = wrapper.get('#ribbon-toggle')
    // Das Label wechselt; ein zweiter Zustand (aria-expanded) sagte dasselbe doppelt.
    expect(toggle.attributes('aria-label')).toBe('Leiste ausklappen')
    expect(toggle.attributes('aria-expanded')).toBeUndefined()
    expect(toggle.attributes('aria-controls')).toBe('environment-ribbon')
    await toggle.trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonExpanded', value: true })
    await flushPromises()
    expect(wrapper.get('nav').classes()).toContain('open')
    expect(wrapper.findAll('.label').map((label) => label.text())).toContain('Einstellungen')
    expect(wrapper.get('#ribbon-toggle').attributes('aria-label')).toBe('Leiste einklappen')
    mounted?.unmount()
    // Neustart mit dem gemerkten Wert.
    const restarted = await ribbon({ ribbonExpanded: true })
    expect(restarted.wrapper.get('nav').classes()).toContain('open')
    expect(restarted.wrapper.findAll('.label')).toHaveLength(15)
  })

  it('ein Klick auf einen Bereich geht an die Umgebung; der Fokus bleibt am Knopf', async () => {
    const { wrapper, choose } = await ribbon()
    const inbox = wrapper.get<HTMLButtonElement>('#ribbon-inbox')
    inbox.element.focus()
    await inbox.trigger('click')
    await flushPromises()
    expect(choose).toHaveBeenCalledWith('inbox')
    expect(document.activeElement).toBe(inbox.element)
  })
})

describe('AppRibbon: Tastatur', () => {
  it('ein Tabstopp am gewählten Bereich; Pfeile, Pos1 und Ende über alle Knöpfe', async () => {
    const { wrapper } = await ribbon()
    const all = buttons(wrapper)
    expect(all.filter((button) => button.attributes('tabindex') === '0').map((b) => b.attributes('id'))).toEqual([
      'ribbon-workspace'
    ])
    const focused = () => document.activeElement?.id
    ;(all[0]!.element as HTMLElement).focus()
    await all[0]!.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('ribbon-features')
    await wrapper.get('#ribbon-features').trigger('keydown', { key: 'End' })
    expect(focused()).toBe('ribbon-toggle')
    await wrapper.get('#ribbon-toggle').trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('ribbon-settings')
    await wrapper.get('#ribbon-settings').trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('ribbon-imports')
    await wrapper.get('#ribbon-imports').trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('ribbon-settings')
    await wrapper.get('#ribbon-settings').trigger('keydown', { key: 'ArrowDown' })
    await wrapper.get('#ribbon-toggle').trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('ribbon-workspace')
    await wrapper.get('#ribbon-workspace').trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('ribbon-toggle')
    await wrapper.get('#ribbon-toggle').trigger('keydown', { key: 'Home' })
    expect(focused()).toBe('ribbon-workspace')
    // Der Tabstopp wandert mit dem Fokus (rovender Tabindex).
    await flushPromises()
    expect(wrapper.get('#ribbon-workspace').attributes('tabindex')).toBe('0')
    expect(wrapper.get('#ribbon-features').attributes('tabindex')).toBe('-1')
  })
})

describe('AppRibbon: Knopf „Einstellungen“ (Entscheidung 15)', () => {
  it('öffnet die Seite settings; der Knopf trägt aria-current="page", der gewählte Bereich bleibt', async () => {
    const { wrapper, choose } = await ribbon()
    await wrapper.get('#ribbon-settings').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
    expect(wrapper.get('#ribbon-settings').attributes('aria-current')).toBe('page')
    expect(wrapper.get('#ribbon-workspace').attributes('aria-current')).toBe('true')
    expect(useSidebarStore().areaOf(folder)).toBe('workspace')
    // Klappt die Seitenleiste weder ein noch aus.
    expect(choose).not.toHaveBeenCalled()
    expect(useSidebarStore().collapsed).toBe(false)
  })
})

describe('AppRibbon: der Bereich folgt der Seite (app-rahmen/65)', () => {
  it('folgt einer Seite, die anders geöffnet wurde, etwa Mod+Shift+F, Suche oder Zurück', async () => {
    const { wrapper } = await ribbon()
    await useViewStore().navigate({ type: 'features' })
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('features')
    expect(wrapper.get('#ribbon-features').attributes('aria-current')).toBe('true')
    await useViewStore().navigate({ type: 'page', kind: 'inbox' })
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('inbox')
    // Das Raster „Alle Sessions“ gehört jetzt zum Workspace.
    await useViewStore().navigate({ type: 'grid' })
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('workspace')
    expect(wrapper.get('#ribbon-workspace').attributes('aria-current')).toBe('true')
  })

  it('Dateien bleibt stehen', async () => {
    await ribbon({ sidebarTabs: { [folder]: 'explorer' } })
    await useViewStore().navigate({ type: 'features' })
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('explorer')
  })

  it('Arbeitsstände bleiben bei Worktree, Hauptordner, Session und Raster stehen; eine andere Seite wählt ihren Bereich (M15, 74)', async () => {
    await ribbon({ sidebarTabs: { [folder]: 'workContexts' } })
    const view = useViewStore()
    const viewOpen = useViewOpenStore()
    await view.navigate({ type: 'worktree', path: '/projekte/demo.worktrees/karte' })
    await view.navigate({ type: 'worktree', path: null })
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('workContexts')
    await viewOpen.showAlone({ kind: 'session', id: session({ id: 'a' }).id, reading: true })
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('workContexts')
    await view.navigate({ type: 'grid' })
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('workContexts')
    await view.navigate({ type: 'page', kind: 'inbox' })
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('inbox')
  })
})

describe('AppRibbon: Grenzfälle', () => {
  it('im Fokusmodus verschwindet es mit der Seitenleiste', async () => {
    const { wrapper } = await ribbon()
    expect(wrapper.get('nav').isVisible()).toBe(true)
    const mainView = useViewStore()
    const mainViewOpen = useViewOpenStore()
    await mainViewOpen.showAlone({ kind: 'session', id: session({ id: 'a' }).id, reading: true })
    useDocumentFocusStore().enter(mainView.activePane!)
    await flushPromises()
    expect(wrapper.get('nav').isVisible()).toBe(false)
    useDocumentFocusStore().exit(false)
    await flushPromises()
    expect(wrapper.get('nav').isVisible()).toBe(true)
  })

  it('bleibt, wenn die Seitenleiste eingeklappt ist', async () => {
    const { wrapper } = await ribbon({ sidebarTabs: { [folder]: 'sessions' }, sidebarCollapsed: true })
    expect(useSidebarStore().collapsed).toBe(true)
    expect(wrapper.get('nav').isVisible()).toBe(true)
  })
})

describe('AppRibbon: schmales Fenster (app-rahmen/68)', () => {
  it('steht eingeklappt, auch wenn es ausgeklappt gemerkt ist; der Knopf zum Ausklappen fehlt', async () => {
    const { wrapper, api } = await ribbon({ sidebarTabs: { [folder]: 'sessions' }, ribbonExpanded: true })
    expect(wrapper.get('nav').classes()).toContain('open')
    useDrawerStore().narrow = true
    await flushPromises()
    expect(wrapper.get('nav').classes()).not.toContain('open')
    expect(wrapper.findAll('.label')).toHaveLength(0)
    expect(wrapper.find('#ribbon-toggle').exists()).toBe(false)
    expect(wrapper.find('#ribbon-settings').exists()).toBe(true)
    // Die gemerkte Einstellung bleibt unberührt: Breit steht es wieder ausgeklappt.
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(useSidebarStore().ribbonExpanded).toBe(true)
    useDrawerStore().narrow = false
    await flushPromises()
    expect(wrapper.get('nav').classes()).toContain('open')
  })

  it('nimmt den Fokus am gewählten Bereich an, wenn die Schublade über das Ribbon geöffnet war', async () => {
    const { wrapper } = await ribbon()
    const drawer = useDrawerStore()
    drawer.narrow = true
    drawer.show('ribbon')
    drawer.focusOpener()
    expect(document.activeElement).toBe(wrapper.get('#ribbon-workspace').element)
  })
})
