/**
 * Ribbon-Bereich einer Nutzer-Erweiterung im Rahmen (erweiterungen/29, Kriterien 2 bis 4): Die Erweiterung
 * `notiz-stapel` kommt aus ihrem Manifest (`mit-ribbon.json`) über den Lader und den Store `user-extensions` ins
 * Register; ihr Bündel ist ein Fake von `loadBundle`. Ohne `vi.doMock`: Die Liste der Kern-Erweiterungen bleibt, wie
 * sie ist.
 */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { contract } from '@src/shared/contract'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import { settingDefaults } from '@src/shared/settings'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'
import AppRibbon from '@src/renderer/src/components/frame/AppRibbon.vue'
import TitleAttention from '@src/renderer/src/components/frame/TitleAttention.vue'
import { absolutePath } from '@src/shared/brands'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { usePluginRegisterStore } from '@src/renderer/src/stores/plugin-register'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import mitRibbon from '@fixtures/erweiterungen/manifeste/gueltig/mit-ribbon.json'
import { mountWithApp } from '@tests/unit/mount'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

const folder = '/projekte/demo'
const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.replaceChildren()
  loadBundle.mockReset()
})

/** Die Liste des Bündels: bekommt das Kontextobjekt und bietet `focusList()`. */
const Liste = defineComponent({
  props: { context: { type: Object, default: undefined } },
  setup(props, { expose }) {
    expose({ focusList: () => document.getElementById('notiz-liste')?.focus() })
    return () => h('ul', { id: 'notiz-liste', tabindex: -1 }, [h('li', props.context ? 'Notiz mit Kontext' : '')])
  }
})
const bundle = (needs = 2) => ({
  default: {
    sidebarLists: { liste: Liste, stapel: Liste },
    ribbonCount: { liste: () => ({ needs }) },
    settingsSection: { render: () => null }
  }
})

/** Ribbon, Seitenleiste und Titelzeile über einem Store mit der Erweiterung; gewählt ist `area`. */
async function mountAll(area: RibbonArea = 'workspace') {
  const settings = { ...settingDefaults(), sidebarTabs: { [folder]: area } }
  const ribbon = mountWithApp(AppRibbon, {
    props: { environmentPath: folder, choose: vi.fn().mockResolvedValue(undefined) },
    attach: true
  })
  const { api, pinia } = ribbon
  api.answer(contract.settings.all, () => settings)
  api.answer(contract.userExtensions.list, () => [
    { id: 'notiz-stapel', place: 'user', state: { kind: 'ready' }, manifest: mitRibbon }
  ])
  const side = mountWithApp(SidePanel, {
    pinia,
    api,
    props: { environmentName: 'demo', environmentPath: folder },
    attach: true,
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  const title = mountWithApp(TitleAttention, { pinia, api })
  mounted.push(ribbon.wrapper as VueWrapper, side.wrapper as VueWrapper, title.wrapper as VueWrapper)
  useEnvironmentStore().environment = { name: 'demo', path: absolutePath(folder) }
  useSettingsStore().follow()
  await useUserExtensionsStore().load()
  await flushPromises()
  return { ribbon: ribbon.wrapper, side: side.wrapper, title: title.wrapper }
}

describe('Ribbon-Bereich einer Nutzer-Erweiterung (erweiterungen/29)', () => {
  it('steht vor „Workflows“, ohne dass das Bündel lädt; der Zähler fehlt bis dahin', async () => {
    loadBundle.mockResolvedValue(bundle())
    const { ribbon, title } = await mountAll()
    const ids = ribbon.findAll('.ribbon-areas button').map((button) => button.attributes('id'))
    expect(ids.indexOf('ribbon-notiz-stapel.liste')).toBe(ids.indexOf('ribbon-workflows') - 1)
    expect(ids.at(-1)).toBe('ribbon-notiz-stapel.stapel')
    expect(ribbon.get('[id="ribbon-notiz-stapel.liste"]').attributes('aria-label')).toBe('Notizen')
    expect(loadBundle).not.toHaveBeenCalled()
    expect(title.text()).not.toContain('2')
  })

  it('beim ersten Öffnen lädt die Liste aus dem Bündel unter der Kopfzeile; dann zählt der Zähler', async () => {
    loadBundle.mockResolvedValue(bundle())
    const { side, ribbon, title } = await mountAll('notiz-stapel.liste')
    await flushPromises()
    expect(loadBundle).toHaveBeenCalledOnce()
    const panel = side.get('[id="sidebar-panel-notiz-stapel.liste"]')
    expect(panel.isVisible()).toBe(true)
    expect(panel.get('[id="sidebar-heading-name-notiz-stapel.liste"]').text()).toBe('Notizen')
    expect(panel.get('#notiz-liste').text()).toBe('Notiz mit Kontext')
    await (side.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement?.id).toBe('notiz-liste')
    // Erst jetzt, mit geladenem Bündel, zählt der Bereich, auch in der Titelzeile.
    expect(ribbon.get('[id="ribbon-notiz-stapel.liste"]').text()).toContain('2')
    expect(title.text()).toContain('2')
  })

  it('abgeschaltet verschwinden Knopf und Liste ohne Neustart', async () => {
    loadBundle.mockResolvedValue(bundle())
    const { ribbon, side } = await mountAll('notiz-stapel.liste')
    await usePluginRegisterStore().setEnabled('notiz-stapel', false)
    await flushPromises()
    expect(ribbon.find('[id="ribbon-notiz-stapel.liste"]').exists()).toBe(false)
    expect(side.find('[id="sidebar-panel-notiz-stapel.liste"]').exists()).toBe(false)
    await usePluginRegisterStore().setEnabled('notiz-stapel', true)
    await flushPromises()
    expect(ribbon.find('[id="ribbon-notiz-stapel.liste"]').exists()).toBe(true)
  })

  it('fehlt im Bündel die Liste eines Bereichs aus dem Manifest: load-failed, der Bereich verschwindet', async () => {
    loadBundle.mockResolvedValue({ default: { sidebarLists: { liste: Liste }, settingsSection: {} } })
    const { ribbon } = await mountAll('notiz-stapel.liste')
    await flushPromises()
    expect(useUserExtensionsStore().failureOf('notiz-stapel')).toBe('load-failed')
    expect(ribbon.find('[id="ribbon-notiz-stapel.liste"]').exists()).toBe(false)
  })
})
