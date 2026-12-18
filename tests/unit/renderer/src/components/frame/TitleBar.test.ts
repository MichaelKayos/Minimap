import { useManualStore } from '@src/renderer/src/stores/manual'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { targets } from '@src/shared/provider-settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import type { View } from '@src/renderer/src/frame/view-history'
import TitleBar from '@src/renderer/src/components/frame/TitleBar.vue'

const environment = { name: 'Nordlicht', path: 'C:/projekte/Nordlicht' } as Environment

afterAll(() => vi.dynamicImportSettled())
let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountBar(
  options: { environment?: Environment; host?: 'win32' | 'darwin' | 'linux'; language?: 'de' | 'en' } = {}
) {
  const mounted = mountWithApp(TitleBar, {
    props: options.environment ? { environment: options.environment } : {},
    attach: true,
    language: options.language ?? 'de',
    api: { host: { id: options.host ?? 'win32' } },
    stubs: { ProjectSetup: true }
  })
  unmount = () => mounted.wrapper.unmount()
  return mounted
}

const key = (type: 'keydown' | 'keyup', init: KeyboardEventInit): void => {
  window.dispatchEvent(new KeyboardEvent(type, init))
}

describe('TitleBar (app-rahmen/28)', () => {
  it('öffnet ohne geladene Umgebung auch bei belegtem Kürzel keinen Session-Dialog', () => {
    mountBar()
    useSettingsStore().set('providerActions', { 'provider-second': targets.chat })
    key('keydown', { key: 'F7', ctrlKey: true })
    expect(useDialogsStore().open).toBeFalsy()
  })
  it('trägt kein Zahnrad für die Anbieter mehr; der Weg dorthin ist die Seite Einstellungen (app-rahmen/76)', () => {
    const { wrapper } = mountBar({ environment })
    expect(wrapper.get('[data-ideate-global]').attributes('aria-label')).toBe('Idee ausarbeiten')
    expect(wrapper.find('button.provider-settings').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Anbieter"]').exists()).toBe(false)
  })
  it('Startseite, Laden, Hinweis: nur ☰ und Ziehfläche, ohne die Teile einer Umgebung', () => {
    const { wrapper } = mountBar()
    const menu = wrapper.get('button[aria-haspopup="menu"]')
    expect(menu.attributes('aria-label')).toBe('Menü')
    expect(menu.attributes('title')).toBe('Menü (Alt)')
    expect(wrapper.find('.sidebar-toggle').exists()).toBe(false)
    expect(wrapper.find('.main').exists()).toBe(false)
    expect(wrapper.get('header').classes()).not.toContain('in-environment')
  })

  it('☰ öffnet das App-Menü unter dem Knopf, in ganzen CSS-Pixeln', async () => {
    const { wrapper, api } = mountBar()
    const button = wrapper.get('button[aria-haspopup="menu"]')
    vi.spyOn(button.element, 'getBoundingClientRect').mockReturnValue({ left: 6.4, bottom: 35.6 } as DOMRect)
    await button.trigger('click')
    expect(api.app.showMenu).toHaveBeenCalledExactlyOnceWith({ x: 6, y: 36 })
  })

  it('Umgebung: beide Seitenleistenknöpfe, der rechte als letzter Knopf', async () => {
    const { wrapper } = mountBar({ environment })
    expect(wrapper.get('header').classes()).toContain('in-environment')
    const toggle = wrapper.get('.sidebar-toggle')
    expect(toggle.attributes('aria-label')).toBe('Seitenleiste')
    expect(toggle.attributes('aria-controls')).toBe('environment-explorer')
    // Breites Fenster, nicht eingeklappt: Die Seitenleiste ist zu sehen.
    expect(toggle.attributes('aria-expanded')).toBe('true')
    // Der Umschalter des Ordners (29) hat `FolderSwitcher.test.ts`; Zurück und Vor (30) gibt es hier noch nicht.
    const folder = wrapper.get('button.switch')
    expect(folder.attributes('title')).toBe('C:/projekte/Nordlicht')
    expect(folder.text()).toBe('Nordlicht')
    expect(folder.find('svg.brand-logo').exists()).toBe(true)
    const right = wrapper.get('.right-sidebar-toggle')
    expect(wrapper.findAll('button').at(-1)?.element).toBe(right.element)
    expect(right.attributes('aria-controls')).toBe('environment-right-sidebar')
    expect(right.attributes('aria-expanded')).toBe('false')
    await right.trigger('click')
    expect(right.attributes('aria-expanded')).toBe('true')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.findComponent({ name: 'ProjectSetup' }).exists()).toBe(true)
    expect(wrapper.find('button.search').exists()).toBe(false)
  })

  it('die Lupe steht direkt vor der rechten Seitenleiste und öffnet die Suche (suche/02)', async () => {
    const { wrapper } = mountBar({ environment })
    const lupe = wrapper.get('.app-search-toggle')
    expect(lupe.element.nextElementSibling).toBe(wrapper.get('.right-sidebar-toggle').element)
    expect(lupe.attributes('aria-label')).toBe('Suchen')
    expect(lupe.attributes('title')).toBe('Suchen (Ctrl+K)')
    expect(lupe.attributes('aria-haspopup')).toBe('dialog')
    expect(lupe.attributes('aria-expanded')).toBe('false')
    await lupe.trigger('click')
    expect(useDialogsStore().open).toEqual({ kind: 'app-search', tab: 'all' })
    // Hervorgehoben wie die Seitenleisten, solange die Suche offen ist (Klickdummy).
    expect(lupe.attributes('aria-expanded')).toBe('true')
  })

  it('die Lupe gibt es auch auf der Startseite, unter macOS mit Cmd (suche/02, Q26)', () => {
    const { wrapper } = mountBar({ host: 'darwin', language: 'en' })
    const lupe = wrapper.get('.app-search-toggle')
    expect(lupe.classes()).toContain('alone')
    expect(lupe.attributes('title')).toBe('Search (Cmd+K)')
    expect(wrapper.findAll('button').at(-1)?.element).toBe(lupe.element)
  })

  it('auf Englisch', () => {
    const { wrapper } = mountBar({ environment, language: 'en' })
    expect(wrapper.get('button[aria-haspopup="menu"]').attributes('title')).toBe('Menu (Alt)')
    expect(wrapper.get('.sidebar-toggle').attributes('aria-label')).toBe('Sidebar')
    expect(wrapper.get('.right-sidebar-toggle').attributes('aria-label')).toBe('Right sidebar')
  })

  it('Schublade offen: Knopf mit aria-expanded, der Rest inert; der Knopf fragt die Umgebung, der Fokus kehrt zu ihm zurück', async () => {
    const { wrapper } = mountBar({ environment })
    const drawer = useDrawerStore()
    const toggled = vi.fn()
    drawer.handleToggle(toggled)
    await wrapper.get('.sidebar-toggle').trigger('click')
    expect(toggled).toHaveBeenCalledOnce()

    drawer.narrow = true
    drawer.open = true
    await nextTick()
    expect(wrapper.get('.sidebar-toggle').attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('.sidebar-toggle').attributes('inert')).toBeUndefined()
    expect(wrapper.get('.main').attributes('inert')).toBeDefined()
    expect(wrapper.get('button[aria-haspopup="menu"]').attributes('inert')).toBeDefined()

    drawer.focusToggle()
    expect(document.activeElement).toBe(wrapper.get('.sidebar-toggle').element)
  })

  it('Der Knopf ist in jeder Breite da; eingeklappt schrumpft der linke Teil, aria-expanded folgt (app-rahmen/31)', async () => {
    const { wrapper } = mountBar({ environment })
    const sidebar = useSidebarStore()
    const toggle = wrapper.get('.sidebar-toggle')
    expect(wrapper.get('header').classes()).not.toContain('side-closed')

    sidebar.setCollapsed(true)
    await nextTick()
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('header').classes()).toContain('side-closed')

    // Im schmalen Fenster zählt die Schublade, nicht der gemerkte Stand.
    const drawer = useDrawerStore()
    drawer.narrow = true
    await nextTick()
    expect(wrapper.get('header').classes()).not.toContain('side-closed')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    drawer.open = true
    await nextTick()
    expect(toggle.attributes('aria-expanded')).toBe('true')
  })

  it('Zurück und Vor (app-rahmen/30): aus ohne Verlauf, mit Tooltip und Kürzel, nur in der Umgebung', async () => {
    const { wrapper } = mountBar({ environment })
    const back = wrapper.get('.history-back')
    const forward = wrapper.get('.history-forward')
    expect(back.attributes('aria-label')).toBe('Zurück')
    expect(back.attributes('title')).toBe('Zurück (Alt+←)')
    expect(forward.attributes('title')).toBe('Vor (Alt+→)')
    expect(back.attributes('disabled')).toBeDefined()
    expect(forward.attributes('disabled')).toBeDefined()

    const history = useViewHistoryStore()
    const show = vi.fn(() => Promise.resolve(true))
    let now: View = { kind: 'features' }
    history.attach({ resolves: () => true, show, current: () => now })
    history.record({ kind: 'grid' })
    history.record({ kind: 'features' })
    await nextTick()
    expect(back.attributes('disabled')).toBeUndefined()
    expect(forward.attributes('disabled')).toBeDefined()

    now = { kind: 'grid' }
    await back.trigger('click')
    expect(show).toHaveBeenCalledExactlyOnceWith({ kind: 'grid' })
    expect(back.attributes('disabled')).toBeDefined()
    expect(forward.attributes('disabled')).toBeUndefined()
  })

  it('Zurück und Vor auf Englisch, unter macOS mit Cmd+[ und Cmd+]; ohne Umgebung gibt es sie nicht', () => {
    const { wrapper } = mountBar({ environment, language: 'en', host: 'darwin' })
    expect(wrapper.get('.history-back').attributes('title')).toBe('Back (Cmd+[)')
    expect(wrapper.get('.history-forward').attributes('title')).toBe('Forward (Cmd+])')
    unmount?.()
    expect(mountBar().wrapper.find('.history-back').exists()).toBe(false)
  })

  it('Alt allein öffnet das Menü am Knopf; AltGr, Alt mit Taste und Alt mit Maus nicht', async () => {
    const { wrapper, api } = mountBar({ environment })
    vi.spyOn(wrapper.get('button[aria-haspopup="menu"]').element, 'getBoundingClientRect').mockReturnValue({
      left: 6,
      bottom: 35
    } as DOMRect)

    key('keydown', { key: 'Alt', altKey: true })
    key('keyup', { key: 'Alt' })
    expect(api.app.showMenu).toHaveBeenCalledExactlyOnceWith({ x: 6, y: 35 })

    // AltGr unter Windows: Strg+Alt.
    key('keydown', { key: 'Control', ctrlKey: true })
    key('keydown', { key: 'Alt', ctrlKey: true, altKey: true })
    key('keydown', { key: 'q', ctrlKey: true, altKey: true })
    key('keyup', { key: 'Alt', ctrlKey: true })
    // Alt+F4 und Alt mit Klick.
    key('keydown', { key: 'Alt', altKey: true })
    key('keydown', { key: 'F4', altKey: true })
    key('keyup', { key: 'Alt' })
    key('keydown', { key: 'Alt', altKey: true })
    window.dispatchEvent(new Event('pointerdown'))
    key('keyup', { key: 'Alt' })
    // Alt+Tab: Das Fenster verliert den Fokus.
    key('keydown', { key: 'Alt', altKey: true })
    window.dispatchEvent(new Event('blur'))
    key('keyup', { key: 'Alt' })
    expect(api.app.showMenu).toHaveBeenCalledOnce()
  })

  it('macOS: kein ☰ und Alt öffnet nichts; das Menü steht in der Menüleiste des Systems', () => {
    const { wrapper, api } = mountBar({ environment, host: 'darwin' })
    expect(wrapper.find('button.bar-button[aria-haspopup="menu"]').exists()).toBe(false)
    expect(wrapper.get('header').classes()).toContain('mac')
    key('keydown', { key: 'Alt', altKey: true })
    key('keyup', { key: 'Alt' })
    expect(api.app.showMenu).not.toHaveBeenCalled()
  })

  it('ein Fenster ohne Fokus nimmt die Titelzeile zurück', async () => {
    const { wrapper } = mountBar({ environment })
    window.dispatchEvent(new Event('blur'))
    await nextTick()
    expect(wrapper.get('header').classes()).toContain('inactive')
    window.dispatchEvent(new Event('focus'))
    await nextTick()
    expect(wrapper.get('header').classes()).not.toContain('inactive')
  })
})

it('zeigt Zurück und Vor auf der Startseite ab dem ersten Handbuchbesuch', async () => {
  const { wrapper, pinia } = mountBar()
  const manual = useManualStore(pinia)
  manual.open()
  await nextTick()
  await wrapper.get('.history-back').trigger('click')
  expect(manual.visible).toBe(false)
  await wrapper.get('.history-forward').trigger('click')
  expect(manual.visible).toBe(true)
})

it('sperrt beide Schubladen während des Handbuchbesuchs', async () => {
  const { wrapper, pinia } = mountBar({ environment })
  useDrawerStore(pinia).narrow = true
  const manual = useManualStore(pinia)
  manual.open()
  await nextTick()
  const toggles = ['.sidebar-toggle', '.right-sidebar-toggle']
  for (const selector of toggles) expect(wrapper.get(selector).attributes('disabled')).toBeDefined()
  await wrapper.get('.history-back').trigger('click')
  for (const selector of toggles) expect(wrapper.get(selector).attributes('disabled')).toBeUndefined()
})
