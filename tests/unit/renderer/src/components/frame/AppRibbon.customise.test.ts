import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import AppRibbon from '@src/renderer/src/components/frame/AppRibbon.vue'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { RIBBON_AREAS, type RibbonArea } from '@src/shared/ribbon-areas'
import { settingDefaults, type SettingValues } from '@src/shared/settings'

const folder = '/projekte/demo'
let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function ribbon(values: Partial<SettingValues> = {}) {
  const { wrapper, api } = mountWithApp(AppRibbon, {
    props: { environmentPath: folder, choose: () => Promise.resolve() },
    api: {
      settings: {
        all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { [folder]: 'sessions' }, ...values })
      }
    },
    attach: true
  })
  mounted = wrapper
  useSettingsStore().follow()
  await flushPromises()
  return { wrapper, api }
}

type Wrapper = Awaited<ReturnType<typeof ribbon>>['wrapper']
const areas = (wrapper: Wrapper) =>
  wrapper.findAll('.ribbon-areas button').map((button) => button.attributes('id')!.replace('ribbon-', ''))
const menuEntries = () => [...document.querySelectorAll<HTMLButtonElement>('.context-menu [role="menuitem"]')]
const labels = () => menuEntries().map((entry) => entry.textContent?.trim())
const without = (...hidden: RibbonArea[]) => RIBBON_AREAS.filter((area) => !hidden.includes(area))

async function choose(label: string): Promise<void> {
  menuEntries()
    .find((entry) => entry.textContent?.trim() === label)!
    .click()
  await flushPromises()
}

async function openMenu(wrapper: Wrapper, selector: string): Promise<void> {
  wrapper.get<HTMLElement>(selector).element.focus()
  await wrapper.get(selector).trigger('keydown', { key: 'F10', shiftKey: true })
  await flushPromises()
}

describe('AppRibbon anpassen: Kontextmenü (app-rahmen/77)', () => {
  it('blendet einen Bereich aus und wieder ein; der Fokus bleibt im Ribbon', async () => {
    const { wrapper, api } = await ribbon()
    await openMenu(wrapper, '#ribbon-inbox')
    expect(labels()).toEqual(['Ausblenden', 'Nach oben', 'Nach unten'])
    await choose('Ausblenden')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonHidden', value: ['inbox'] })
    expect(areas(wrapper)).toEqual(without('inbox'))
    expect(document.activeElement?.id).toBe('ribbon-workflows')

    await wrapper.get('#ribbon-settings').trigger('contextmenu')
    await flushPromises()
    expect(labels()).toEqual(['Inbox einblenden', 'Zurücksetzen'])
    await choose('Inbox einblenden')
    expect(areas(wrapper)).toEqual(RIBBON_AREAS)
  })

  it('verschiebt per Menü; am Rand ist die Richtung gesperrt', async () => {
    const { wrapper } = await ribbon()
    await openMenu(wrapper, '#ribbon-workspace')
    expect(menuEntries().map((entry) => entry.getAttribute('aria-disabled'))).toEqual([null, 'true', null])
    await choose('Nach unten')
    expect(areas(wrapper).slice(0, 3)).toEqual(['features', 'workspace', 'inbox'])
    expect(document.activeElement?.id).toBe('ribbon-workspace')
    await openMenu(wrapper, '#ribbon-workspace')
    await choose('Nach oben')
    expect(areas(wrapper)).toEqual(RIBBON_AREAS)
  })

  it('setzt Reihenfolge und Sichtbarkeit zurück', async () => {
    const { wrapper } = await ribbon({ ribbonOrder: [registeredArea('studio').id], ribbonHidden: ['inbox'] })
    expect(areas(wrapper)[0]).toBe('studio')
    await openMenu(wrapper, '#ribbon-studio')
    await choose('Zurücksetzen')
    expect(areas(wrapper)).toEqual(RIBBON_AREAS)
  })

  it('neben den Bereichen gibt es ohne Änderung kein Menü', async () => {
    const { wrapper } = await ribbon()
    await wrapper.get('#ribbon-settings').trigger('contextmenu')
    await flushPromises()
    expect(menuEntries()).toHaveLength(0)
  })
})

describe('AppRibbon anpassen: gewählter Bereich ausgeblendet', () => {
  it('der erste Knopf trägt den Tabstopp und nimmt den Fokus der Schublade an', async () => {
    // Gemerkt ist das frühere „sessions“: Es gilt als Workspace, und der ist ausgeblendet.
    const { wrapper } = await ribbon({ ribbonHidden: ['workspace'] })
    const stops = wrapper.findAll('button').filter((button) => button.attributes('tabindex') === '0')
    expect(stops.map((button) => button.attributes('id'))).toEqual(['ribbon-features'])
    const drawer = useDrawerStore()
    drawer.narrow = true
    drawer.show('ribbon')
    drawer.focusOpener()
    expect(document.activeElement?.id).toBe('ribbon-features')
  })

  it('sind alle ausgeblendet, bleibt Einstellungen erreichbar', async () => {
    const { wrapper } = await ribbon({ ribbonHidden: [...RIBBON_AREAS] })
    expect(areas(wrapper)).toEqual([])
    expect(wrapper.get('#ribbon-imports').attributes('tabindex')).toBe('0')
  })
})

describe('AppRibbon anpassen: Ziehen', () => {
  /** Ein Zug wie im Browser; happy-dom kennt kein Layout, darum bekommt jeder Knopf sein Rechteck. */
  function dragging(wrapper: Wrapper) {
    wrapper.findAll<HTMLElement>('.ribbon-areas button').forEach((button, index) => {
      vi.spyOn(button.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, index * 38, 34, 36))
    })
    const data = new Map<string, string>()
    const dataTransfer = {
      setData: (type: string, value: string) => data.set(type, value),
      get types() {
        return [...data.keys()]
      }
    }
    return (selector: string, type: string, clientY = 0) =>
      wrapper.get(selector).trigger(type, { dataTransfer, clientY })
  }

  it('setzt den Bereich an die Lücke unter dem Zeiger und zeigt sie vorher', async () => {
    const { wrapper, api } = await ribbon()
    const fire = dragging(wrapper)
    await fire('#ribbon-studio', 'dragstart')
    await fire('nav', 'dragover', 40)
    expect(wrapper.get('.drop-before button').attributes('id')).toBe('ribbon-features')
    await fire('nav', 'drop', 40)
    expect(areas(wrapper)).toEqual(['workspace', 'studio', ...without('workspace', registeredArea('studio').id)])
    expect(api.settings.set).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.drop-before').exists()).toBe(false)
  })

  it('unter dem letzten steht der Strich dahinter; an der eigenen Stelle gibt es keinen', async () => {
    const { wrapper, api } = await ribbon()
    const fire = dragging(wrapper)
    await fire('#ribbon-workspace', 'dragstart')
    await fire('nav', 'dragover', 900)
    expect(wrapper.get('.drop-after button').attributes('id')).toBe('ribbon-monitor')
    await fire('nav', 'dragover', 5)
    expect(wrapper.find('.drop-before, .drop-after').exists()).toBe(false)
    await fire('nav', 'drop', 5)
    expect(api.settings.set).not.toHaveBeenCalled()
  })

  it('Fremdes nimmt das Ribbon nicht an; Einstellungen und Ausklappen sind nicht ziehbar', async () => {
    const { wrapper, api } = await ribbon()
    const fire = dragging(wrapper)
    await fire('nav', 'dragover', 40)
    await fire('nav', 'drop', 40)
    expect(wrapper.find('.drop-before').exists()).toBe(false)
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(wrapper.get('#ribbon-inbox').attributes('draggable')).toBe('true')
    expect(wrapper.get('#ribbon-settings').attributes('draggable')).toBe('false')
    expect(wrapper.get('#ribbon-toggle').attributes('draggable')).toBe('false')
  })
})
