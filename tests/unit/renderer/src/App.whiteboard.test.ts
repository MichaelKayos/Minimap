import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import App from '@src/renderer/src/App.vue'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'
// Kalte Übersetzung nicht im ersten Fall (infrastructure/24).
import '@src/renderer/src/components/whiteboard/WhiteboardHost.vue'

const EnvironmentView = defineComponent(() => () => h('input', { class: 'inside' }))

enableAutoUnmount(afterEach)
afterAll(() => vi.dynamicImportSettled())

async function mountApp(environment: { name: string; path: string } | null) {
  const mounted = mountWithApp(App, {
    attach: true,
    stubs: { EnvironmentView, ProjectSetup: true },
    api: {
      app: {
        environment: () => Promise.resolve(environment),
        claudeStatus: () => Promise.resolve({ state: 'ok' as const })
      },
      environments: { recent: () => Promise.resolve([]) },
      sessions: { overviews: () => Promise.resolve({}) },
      whiteboards: { list: () => Promise.resolve({ files: [], unreadable: [] }) }
    }
  })
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  const toggle = mounted.wrapper.get('button[aria-label="Auf der App zeichnen"]')
  const app = mounted.wrapper.get<HTMLElement>('.app-view')
  const click = async () => {
    await toggle.trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
  }
  return { ...mounted, toggle, app, click }
}

describe('Whiteboard im Fenster (app-whiteboards/02)', () => {
  it('der Umschalter steht links neben der Lupe, auch auf der Startseite; „Neues Whiteboard“ nur mit Ordner dazwischen', async () => {
    for (const environment of [null, { name: 'Nordlicht', path: '/p/Nordlicht' }]) {
      const { toggle, wrapper } = await mountApp(environment)
      const after = [toggle.element.nextElementSibling, toggle.element.nextElementSibling?.nextElementSibling]
      const names = after.map((element) => element?.getAttribute('aria-label'))
      if (environment) expect(names).toEqual(['Neues Whiteboard', 'Suchen'])
      else expect(names[0]).toBe('Suchen')
      expect(toggle.attributes('aria-pressed')).toBe('false')
      wrapper.unmount()
    }
  })

  it('legt das Whiteboard darüber, sperrt die App erst mit dem Stift und nimmt es wieder weg; der Fokus kehrt zurück', async () => {
    const { wrapper, toggle, app, click } = await mountApp({ name: 'Nordlicht', path: '/p/Nordlicht' })
    const field = wrapper.get<HTMLElement>('input.inside').element
    field.focus()
    await click()
    const surface = wrapper.get('section[aria-label="Auf der App zeichnen"]')
    expect(toggle.attributes('aria-pressed')).toBe('true')
    expect(app.element.inert).toBe(false)
    const search = wrapper.get<HTMLButtonElement>('button[aria-label="Suchen"]')
    expect(search.element.disabled).toBe(false)
    await wrapper.get('button[aria-label="Stift"]').trigger('click')
    await flushPromises()
    expect(app.element.inert).toBe(true)
    expect(search.element.disabled).toBe(true)
    expect(document.activeElement).toBe(surface.element)
    expect(wrapper.get('input.inside').element).toBe(field)

    // Eine Rückfrage steht in der App: Solange sie offen ist, sperrt nur sie.
    const overlays = useOverlaysStore()
    const menu = overlays.open('menu')
    await flushPromises()
    expect(app.element.inert).toBe(true)
    overlays.close(menu)
    const question = overlays.open('dialog')
    await flushPromises()
    expect(app.element.inert).toBe(false)
    overlays.close(question)
    await flushPromises()
    expect(app.element.inert).toBe(true)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(useWhiteboardStore().shown).toBe(false)
    expect(wrapper.find('section.whiteboard').exists()).toBe(false)
    expect(app.element.inert).toBe(false)
    expect(document.activeElement).toBe(field)
  })
})
