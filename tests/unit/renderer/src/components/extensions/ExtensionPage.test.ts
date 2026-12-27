/**
 * Die Seite einer Nutzer-Erweiterung im Rahmen des Hosts (erweiterungen/10, Q13, Q17): Überschrift und Rückweg vom
 * Host, darunter die Komponente der Erweiterung mit Kontextobjekt; ihr Bündel lädt erst beim Öffnen.
 */
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import ExtensionPage from '@src/renderer/src/components/extensions/ExtensionPage.vue'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

const manifest = {
  id: 'zaehler',
  name: 'Zähler',
  version: '1.0.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  contributes: { pages: { uebersicht: { title: 'overview' } } },
  messages: { en: { overview: 'Overview' }, de: { overview: 'Übersicht' } }
}

async function open() {
  const api = createFakeApi()
  api.answer(contract.userExtensions.list, () => [{ id: 'zaehler', place: 'user', state: { kind: 'ready' }, manifest }])
  const { wrapper } = mountWithApp(ExtensionPage, { api, props: { page: 'zaehler.uebersicht' } })
  await useUserExtensionsStore().load()
  await flushPromises()
  return wrapper
}

describe('ExtensionPage (erweiterungen/10)', () => {
  it('zeigt die Komponente der Erweiterung unter der Überschrift des Hosts, mit dem Kontextobjekt', async () => {
    const Page = defineComponent({
      props: { context: { type: Object, required: true } },
      setup: (props) => () => h('p', { class: 'eigene' }, typeof (props.context as { api?: unknown }).api)
    })
    loadBundle.mockResolvedValue({ default: { pages: { uebersicht: Page } } })
    const wrapper = await open()
    expect(wrapper.get('h1').text()).toBe('Übersicht')
    expect(wrapper.get('.body .eigene').text()).toBe('object')
    expect(loadBundle).toHaveBeenCalledWith('minimap-extension://zaehler/dist/renderer.js')
  })

  it('lädt das Bündel nicht: ein Wort statt der Seite', async () => {
    loadBundle.mockRejectedValue(new TypeError('x'))
    const wrapper = await open()
    expect(wrapper.get('[role="status"]').text()).toBe('fehlgeschlagen · lädt nicht')
  })
})
