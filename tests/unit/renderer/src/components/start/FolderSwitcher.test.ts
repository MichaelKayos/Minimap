import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment, RecentEnvironment } from '@src/shared/environment'
import FolderSwitcher from '@src/renderer/src/components/start/FolderSwitcher.vue'

const current = { name: 'Nordlicht', path: 'C:/projekte/Nordlicht' } as Environment
const recent: RecentEnvironment[] = [
  { name: 'Westlicht', path: 'C:/projekte/Westlicht', openedAt: 3 },
  { ...current, openedAt: 2 },
  { name: 'Suedlicht', path: 'C:/projekte/Suedlicht', openedAt: 1 }
]

const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

function mountSwitcher(list: RecentEnvironment[] = recent, language: 'de' | 'en' = 'de') {
  const result = mountWithApp(FolderSwitcher, {
    props: { environment: current },
    attach: true,
    language,
    api: { environments: { recent: () => Promise.resolve(list) } }
  })
  mounted.push(result.wrapper)
  return result
}

const focused = (): string => document.activeElement?.textContent?.trim() ?? ''

describe('FolderSwitcher (app-rahmen/29)', () => {
  it('zeigt Logo, Ordnername und Branch; der Tooltip nennt den Pfad', async () => {
    const { wrapper, api } = mountSwitcher()
    const button = wrapper.get('button.switch')
    expect(button.find('svg.brand-logo').exists()).toBe(true)
    expect(button.get('.name').text()).toBe('Nordlicht')
    expect(button.attributes('title')).toBe('C:/projekte/Nordlicht')
    expect(button.attributes('aria-haspopup')).toBe('menu')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('.branch').exists()).toBe(false)
    api.emit('git.branch', 'feature/umschalter')
    await flushPromises()
    expect(wrapper.get('.branch').text()).toBe('feature/umschalter')
  })

  it('meldet sich einmal für den Branch an', () => {
    const { api } = mountSwitcher()
    expect(api.git.watchBranch).toHaveBeenCalledOnce()
  })

  it('Klick öffnet das Menü: Überschrift, Einträge mit Name und Pfad, Häkchen am aktuellen, Ordner öffnen, Startseite', async () => {
    const { wrapper } = mountSwitcher()
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    expect(wrapper.get('button.switch').attributes('aria-expanded')).toBe('true')
    const menu = wrapper.get('[role="menu"]')
    expect(menu.text()).toContain('Zuletzt geöffnet')
    const radios = menu.findAll('[role="menuitemradio"]')
    expect(radios.map((item) => item.get('.entry-name').text())).toEqual(['Westlicht', 'Nordlicht', 'Suedlicht'])
    expect(radios[1]!.get('.path').text()).toBe('C:/projekte/Nordlicht')
    expect(radios.map((item) => item.attributes('aria-checked'))).toEqual(['false', 'true', 'false'])
    const actions = menu.findAll('[role="menuitem"]')
    expect(actions.map((item) => item.get('.text').text())).toEqual(['Ordner öffnen …', 'Startseite'])
    expect(actions[0]!.get('kbd').text()).toBe('Ctrl+Shift+O')
  })

  it('der aktuelle Ordner steht im Menü, auch wenn er nicht in der Liste ist', async () => {
    const { wrapper } = mountSwitcher([recent[0]!])
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    const radios = wrapper.findAll('[role="menuitemradio"]')
    expect(radios.map((item) => item.attributes('aria-checked'))).toEqual(['true', 'false'])
  })

  it('Tastatur: Enter öffnet mit Fokus am aktuellen Ordner, Pfeile laufen im Kreis, Pos1 und Ende springen, Esc gibt den Fokus zurück', async () => {
    const { wrapper } = mountSwitcher()
    const button = wrapper.get('button.switch')
    ;(button.element as HTMLElement).focus()
    await button.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(focused()).toContain('Nordlicht')

    const menu = wrapper.get('[role="menu"]')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toContain('Suedlicht')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toContain('Ordner öffnen')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('Startseite')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toContain('Westlicht')
    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('Startseite')
    await menu.trigger('keydown', { key: 'Home' })
    expect(focused()).toContain('Westlicht')
    await menu.trigger('keydown', { key: 'End' })
    expect(focused()).toBe('Startseite')

    await menu.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button.element)
  })

  it('Leertaste und Pfeil runter öffnen ebenfalls; Tab verlässt das Menü', async () => {
    const { wrapper } = mountSwitcher()
    const button = wrapper.get('button.switch')
    await button.trigger('keydown', { key: ' ' })
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
    await wrapper.get('[role="menu"]').trigger('keydown', { key: 'Tab' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    await button.trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
  })

  it('ein anderer Ordner öffnet sich neben diesem Fenster, der aktuelle schließt nur das Menü', async () => {
    const { wrapper, api } = mountSwitcher()
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="menuitemradio"]')[1]!.trigger('click')
    expect(api.environments.openBeside).not.toHaveBeenCalled()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)

    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="menuitemradio"]')[0]!.trigger('click')
    expect(api.environments.openBeside).toHaveBeenCalledExactlyOnceWith('C:/projekte/Westlicht')
    expect(api.environments.open).not.toHaveBeenCalled()
  })

  it('„Ordner öffnen …“ und „Startseite“ gehen ihren Weg', async () => {
    const { wrapper, api } = mountSwitcher()
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="menuitem"]')[0]!.trigger('click')
    expect(api.environments.chooseBeside).toHaveBeenCalledOnce()
    expect(api.environments.choose).not.toHaveBeenCalled()

    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="menuitem"]')[1]!.trigger('click')
    expect(api.app.showStartPage).toHaveBeenCalledOnce()
  })

  describe('Öffnen im Gang', () => {
    const mountBeside = (environments: { openBeside?: () => Promise<void>; chooseBeside?: () => Promise<void> }) => {
      const result = mountWithApp(FolderSwitcher, {
        props: { environment: current },
        attach: true,
        api: { environments: { recent: () => Promise.resolve(recent), ...environments } }
      })
      mounted.push(result.wrapper)
      return result
    }
    const pick = async (wrapper: VueWrapper, selector: string, index: number) => {
      await wrapper.get('button.switch').trigger('click')
      await flushPromises()
      await wrapper.findAll(selector)[index]!.trigger('click')
    }

    it('zeigt am Knopf Kreis und Wort, bis der andere Ordner geöffnet ist', async () => {
      let finish!: () => void
      const { wrapper } = mountBeside({ openBeside: () => new Promise<void>((resolve) => (finish = resolve)) })
      await pick(wrapper, '[role="menuitemradio"]', 0)
      const button = wrapper.get('button.switch')
      expect(button.attributes('aria-busy')).toBe('true')
      expect(button.get('.busy-word').text()).toBe('Ordner wird geöffnet …')
      expect(button.find('.spinner').exists()).toBe(true)
      finish()
      await flushPromises()
      expect(button.attributes('aria-busy')).toBe('false')
      expect(button.find('.busy-word').exists()).toBe(false)
      expect(wrapper.find('.failure').exists()).toBe(false)
    })

    it('„Ordner öffnen …“ zeigt es auch, und ein Abbruch im Dialog räumt es sofort weg', async () => {
      let cancel!: () => void
      const { wrapper } = mountBeside({ chooseBeside: () => new Promise<void>((resolve) => (cancel = resolve)) })
      await pick(wrapper, '[role="menuitem"]', 0)
      expect(wrapper.get('button.switch').attributes('aria-busy')).toBe('true')
      cancel()
      await flushPromises()
      expect(wrapper.get('button.switch').attributes('aria-busy')).toBe('false')
      expect(wrapper.find('.failure').exists()).toBe(false)
    })

    it('zeigt einen Hinweis, wenn das Öffnen scheitert, und schließt ihn auf Wunsch', async () => {
      const { wrapper } = mountBeside({ openBeside: () => Promise.reject(new Error('nein')) })
      await pick(wrapper, '[role="menuitemradio"]', 0)
      await flushPromises()
      expect(wrapper.get('button.switch').attributes('aria-busy')).toBe('false')
      expect(wrapper.get('.failure').attributes('role')).toBe('alert')
      expect(wrapper.get('.failure').text()).toContain('Der Ordner ließ sich nicht öffnen')
      await wrapper.get('.failure button').trigger('click')
      expect(wrapper.find('.failure').exists()).toBe(false)
    })
  })

  it('ein Klick daneben schließt das Menü', async () => {
    const { wrapper } = mountSwitcher()
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('auf Englisch', async () => {
    const { wrapper } = mountSwitcher(recent, 'en')
    await wrapper.get('button.switch').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="menu"]').text()).toContain('Recently opened')
    expect(wrapper.findAll('[role="menuitem"]')[1]!.text()).toBe('Home')
  })
})
