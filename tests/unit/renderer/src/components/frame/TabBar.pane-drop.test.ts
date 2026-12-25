import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import TabBar from '@src/renderer/src/components/frame/TabBar.vue'
import { PANE_TAB_DWELL_MS } from '@src/renderer/src/composables/use-pane-tab-drop'
import type { Content } from '@src/renderer/src/frame/layout'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'

/** Ein Feld, an der Kopfzeile auf einen Tab gezogen (app-rahmen/100). */

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  vi.useRealTimers()
})

const file = (path: string): Content => ({ kind: 'file', path })

/** In der Leiste: der lose Tab mit dem Board, vorn ein Workspace-Tab mit b.md und c.md, rechts einer mit a.md. */
async function mountBar() {
  const mounted = mountWithApp(TabBar, { attach: true })
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewOpen = useViewOpenStore()
  const drag = useDragStore()
  await viewTabs.showWorkspace()
  await viewOpen.open(file('a.md'))
  await view.navigate({ type: 'board', feature: 'f' })
  await viewTabs.newWorkspaceTab()
  await viewOpen.open(file('b.md'))
  await viewOpen.open(file('c.md'))
  await flushPromises()
  const pane = viewTabs.paneOfFile('c.md')!
  const tabs = () => mounted.wrapper.findAll<HTMLElement>('[role="tab"]')
  const dataTransfer = { types: ['application/x-minimap-pane'], dropEffect: 'none' }
  /** Wie `use-pane-handle.ts`: Der Zug des Felds beginnt im nächsten Takt. */
  const grab = async () => {
    drag.paneDragStarted(pane)
    await vi.advanceTimersByTimeAsync(0)
  }
  const fire = (index: number, type: string) => tabs()[index]!.trigger(type, { dataTransfer })
  return { ...mounted, view, drag, pane, tabs, grab, fire }
}

describe('TabBar: Feld auf einen Tab (app-rahmen/100)', () => {
  it('nach kurzem Verweilen kommt der Tab nach vorn; vorher zeigt er nur, dass er das Feld nimmt', async () => {
    const { tabs, grab, fire } = await mountBar()
    const front = useViewTabsStore().frontTab!.id
    await grab()
    await fire(2, 'dragenter')
    await fire(2, 'dragover')
    expect(tabs()[2]!.classes()).toContain('pane-drop')
    await vi.advanceTimersByTimeAsync(PANE_TAB_DWELL_MS - 1)
    expect(useViewTabsStore().frontTab!.id).toBe(front)
    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(useViewTabsStore().frontTab!.id).toBe(useViewTabsStore().tabList[2]!.id)
  })

  it('Verlassen vor der Zeit lässt den vorderen Tab', async () => {
    const { tabs, grab, fire } = await mountBar()
    const front = useViewTabsStore().frontTab!.id
    await grab()
    await fire(2, 'dragover')
    await fire(2, 'dragleave')
    expect(tabs()[2]!.classes()).not.toContain('pane-drop')
    await vi.advanceTimersByTimeAsync(PANE_TAB_DWELL_MS * 2)
    expect(useViewTabsStore().frontTab!.id).toBe(front)
  })

  it('Loslassen legt das Feld in den Tab, rechts neben dessen aktives; der Zug endet', async () => {
    const { view, drag, pane, tabs, grab, fire } = await mountBar()
    await grab()
    await fire(2, 'dragover')
    await fire(2, 'drop')
    await flushPromises()
    expect(useViewTabsStore().frontTab!.id).toBe(useViewTabsStore().tabList[2]!.id)
    expect(view.panes.map(({ content }) => content)).toEqual([file('a.md'), file('c.md')])
    expect(view.activePane).toBe(pane)
    expect(drag.dragging).toBeUndefined()
    expect(tabs()[2]!.classes()).not.toContain('pane-drop')
  })

  it('der eigene Tab und der lose nehmen nichts an', async () => {
    const { tabs, grab, fire } = await mountBar()
    const before = useViewTabsStore().tabs
    await grab()
    for (const index of [0, 1]) {
      await fire(index, 'dragover')
      expect(tabs()[index]!.classes()).not.toContain('pane-drop')
      await fire(index, 'drop')
    }
    await vi.advanceTimersByTimeAsync(PANE_TAB_DWELL_MS)
    expect(useViewTabsStore().tabs).toBe(before)
  })

  it('ein gezogener Tab ist kein Feld: Umordnen zeigt keinen Zustand für ein Feld und bringt nichts nach vorn', async () => {
    const { wrapper, tabs } = await mountBar()
    const front = useViewTabsStore().frontTab!.id
    const data = new Map<string, string>()
    const dataTransfer = {
      setData: (type: string, value: string) => data.set(type, value),
      get types() {
        return [...data.keys()]
      }
    }
    await tabs()[2]!.trigger('dragstart', { dataTransfer })
    await tabs()[0]!.trigger('dragover', { dataTransfer })
    await wrapper.get('.tab-row').trigger('dragover', { dataTransfer, clientX: 0 })
    expect(wrapper.find('.pane-drop').exists()).toBe(false)
    expect(tabs()[0]!.classes()).toContain('drop-before')
    await vi.advanceTimersByTimeAsync(PANE_TAB_DWELL_MS)
    expect(useViewTabsStore().frontTab!.id).toBe(front)
  })
})
