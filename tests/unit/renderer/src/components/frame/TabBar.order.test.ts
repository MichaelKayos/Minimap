import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import TabBar from '@src/renderer/src/components/frame/TabBar.vue'

/** Drei Tabs: der lose mit dem Raster, ein fester mit dem Archiv, vorn ein Workspace-Tab. */
async function mountBar() {
  const mounted = mountWithApp(TabBar, { attach: true })
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  await viewTabs.openInNewTab({ view: { kind: 'archive' } })
  await viewTabs.showWorkspace()
  await flushPromises()
  return { ...mounted, view }
}

type Wrapper = Awaited<ReturnType<typeof mountBar>>['wrapper']
const tabsOf = (wrapper: Wrapper) => wrapper.findAll<HTMLElement>('[role="tab"]')
const kinds = () => useViewTabsStore().tabList.map(({ kind }) => kind)

/** Ein Zug wie im Browser; happy-dom kennt kein Layout, darum bekommt jeder Tab sein Rechteck (120 px breit). */
function dragging(wrapper: Wrapper) {
  tabsOf(wrapper).forEach((tab, index) => {
    vi.spyOn(tab.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(index * 120, 0, 120, 32))
  })
  const data = new Map<string, string>()
  const dataTransfer = {
    setData: (type: string, value: string) => data.set(type, value),
    get types() {
      return [...data.keys()]
    }
  }
  return (target: 'row' | number, type: string, clientX = 0) =>
    (target === 'row' ? wrapper.get('.tab-row') : tabsOf(wrapper)[target]!).trigger(type, { dataTransfer, clientX })
}

describe('TabBar: Umordnen (app-rahmen/99)', () => {
  it('jeder Tab ist ziehbar; ein Strich zeigt die Lücke, das Loslassen setzt den Tab dorthin', async () => {
    const { wrapper, view } = await mountBar()
    expect(tabsOf(wrapper).every((tab) => tab.attributes('draggable') === 'true')).toBe(true)
    const front = useViewTabsStore().frontTab?.id
    const shown = view.view
    const fire = dragging(wrapper)
    await fire(2, 'dragstart')
    await fire('row', 'dragover', 10)
    expect(tabsOf(wrapper)[0]!.classes()).toContain('drop-before')
    await fire('row', 'drop', 10)
    expect(kinds()).toEqual(['workspace', 'loose', 'kept'])
    expect(wrapper.find('.drop-before, .drop-after').exists()).toBe(false)
    // Umordnen wechselt weder den vorderen Tab noch die Ansicht.
    expect(useViewTabsStore().frontTab?.id).toBe(front)
    expect(view.view).toBe(shown)
  })

  it('hinter dem letzten steht der Strich danach; an der eigenen Stelle gibt es keinen', async () => {
    const { wrapper } = await mountBar()
    const fire = dragging(wrapper)
    await fire(0, 'dragstart')
    await fire('row', 'dragover', 900)
    expect(tabsOf(wrapper)[2]!.classes()).toContain('drop-after')
    await fire('row', 'dragover', 100)
    expect(wrapper.find('.drop-before, .drop-after').exists()).toBe(false)
    await fire('row', 'drop', 100)
    expect(kinds()).toEqual(['loose', 'kept', 'workspace'])
  })

  it('Fremdes nimmt die Reihe nicht an, etwa ein Feld oder eine Datei', async () => {
    const { wrapper } = await mountBar()
    const dataTransfer = { types: ['application/x-minimap-pane'] }
    const row = wrapper.get('.tab-row')
    await row.trigger('dragover', { dataTransfer, clientX: 10 })
    await row.trigger('drop', { dataTransfer, clientX: 10 })
    expect(wrapper.find('.drop-before').exists()).toBe(false)
    expect(kinds()).toEqual(['loose', 'kept', 'workspace'])
  })

  it('der verschobene Tab behält den Fokus', async () => {
    const { wrapper } = await mountBar()
    const front = useViewTabsStore().frontTab!.id
    tabsOf(wrapper)[2]!.element.focus()
    useViewTabsStore().moveTab(front, 0)
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get(`[data-tab="${front}"]`).element)
    expect(tabsOf(wrapper)[0]!.attributes('data-tab')).toBe(String(front))
  })
})

describe('TabBar: Überlauf (app-rahmen/99)', () => {
  it('rollt der Reihe den vorderen Tab ins Bild, wann immer er wechselt, ohne weiches Rollen', async () => {
    const { wrapper } = await mountBar()
    const scroll = vi.fn()
    tabsOf(wrapper).forEach((tab) => (tab.element.scrollIntoView = scroll))
    await useViewTabsStore().showTab(useViewTabsStore().tabList[0]!.id)
    await flushPromises()
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
    expect(scroll.mock.contexts.at(-1)).toBe(tabsOf(wrapper)[0]!.element)
  })

  it('wird die Reihe schmaler, rollt sie den vorderen Tab wieder ins Bild', async () => {
    let resized: (() => void) | undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback
        }
        observe() {}
        disconnect() {}
      }
    )
    const { wrapper } = await mountBar()
    const scroll = vi.fn()
    tabsOf(wrapper).forEach((tab) => (tab.element.scrollIntoView = scroll))
    resized!()
    expect(scroll.mock.contexts.at(-1)).toBe(wrapper.get(`[data-tab="${useViewTabsStore().frontTab?.id}"]`).element)
    vi.unstubAllGlobals()
  })

  it('das senkrechte Mausrad rollt die Reihe waagerecht', async () => {
    const { wrapper } = await mountBar()
    const row = wrapper.get<HTMLElement>('.tab-row')
    row.element.scrollLeft = 0
    const wheel = new WheelEvent('wheel', { deltaY: 80, bubbles: true, cancelable: true })
    row.element.dispatchEvent(wheel)
    expect(row.element.scrollLeft).toBe(80)
    expect(wheel.defaultPrevented).toBe(true)
  })

  it('mit zwanzig Tabs: jeder mindestens 120 px breit, die Reihe rollt waagerecht, ohne Grenze', async () => {
    const { wrapper } = await mountBar()
    for (let n = 0; n < 17; n++) await useViewTabsStore().newWorkspaceTab()
    await flushPromises()
    expect(tabsOf(wrapper)).toHaveLength(20)
    // happy-dom rechnet kein Layout: Die Regeln stehen in der Leiste, das Bild zeigt die Prüfung in der App.
    const source = (await import('@src/renderer/src/components/frame/TabBar.vue?raw')).default
    const rule = (selector: string) => new RegExp(`\\n${selector.replace('.', '\\.')} \\{([^}]*)\\}`).exec(source)?.[1]
    expect(rule('.tab-row')).toMatch(/overflow-x: auto;/)
    expect(rule('.tab-row')).toMatch(/min-width: 0;/)
    expect(rule('.tab')).toMatch(/min-width: 120px;/)
    expect(rule('.tab')).toMatch(/flex: 0 1 240px;/)
  })
})
