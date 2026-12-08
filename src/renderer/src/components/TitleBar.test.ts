import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '../../../../tests/unit/mount'
import type { Environment } from '../../../shared/environment'
import { useDrawerStore } from '../stores/drawer'
import { useSidebarStore } from '../stores/sidebar'
import { useTerminalsStore } from '../stores/terminals'
import { useViewHistoryStore } from '../stores/view-history'
import type { View } from '../view-history'
import TitleBar from './TitleBar.vue'

const environment = { name: 'Nordlicht', path: 'C:/projekte/Nordlicht' } as Environment

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountBar(options: { environment?: Environment; host?: 'win32' | 'darwin' | 'linux'; language?: 'de' | 'en' } = {}) {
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

  it('Umgebung: Knopf der Seitenleiste, Logo und Ordner, „Datei suchen“ mit Kürzel', async () => {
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
    // ☰, Seitenleiste, Zurück und Vor (30), der Umschalter des Ordners (29), die Suche.
    expect(wrapper.findAll('button').map((button) => button.classes()[0])).toEqual(['bar-button', 'bar-button', 'bar-button', 'bar-button', 'switch', 'search'])
    expect(wrapper.findComponent({ name: 'ProjectSetup' }).exists()).toBe(true)

    const search = wrapper.get('button.search')
    expect(search.get('.label').text()).toBe('Datei suchen')
    expect(search.get('kbd').text()).toBe('Ctrl+P')
    expect(search.get('kbd').attributes('aria-hidden')).toBe('true')
    expect(search.attributes('title')).toBe('Datei suchen (Ctrl+P)')
    const openSearch = vi.spyOn(useTerminalsStore(), 'openSearch').mockImplementation(() => {})
    await search.trigger('click')
    expect(openSearch).toHaveBeenCalledOnce()
  })

  it('auf Englisch', () => {
    const { wrapper } = mountBar({ environment, language: 'en' })
    expect(wrapper.get('button[aria-haspopup="menu"]').attributes('title')).toBe('Menu (Alt)')
    expect(wrapper.get('button.search .label').text()).toBe('Find file')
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

    sidebar.collapsed = true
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
    const show = vi.fn(() => Promise.resolve())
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
    vi.spyOn(wrapper.get('button[aria-haspopup="menu"]').element, 'getBoundingClientRect').mockReturnValue({ left: 6, bottom: 35 } as DOMRect)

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
