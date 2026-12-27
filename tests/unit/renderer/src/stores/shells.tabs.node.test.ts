import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content } from '@src/renderer/src/frame/layout'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'

/** Shells und Tabs (terminal/42, app-rahmen/92): die Kachel öffnet im losen Tab oder bringt den Tab der Shell nach vorn. */

const file = (path: string): Content => ({ kind: 'file', path })
const shell = (id: string): Content => ({ kind: 'shell', shell: id })

let view: ReturnType<typeof useViewStore>
let viewTabs: ReturnType<typeof useViewTabsStore>
let shells: ReturnType<typeof useShellsStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  viewTabs = useViewTabsStore()
  shells = useShellsStore()
})

const contents = (): (Content | undefined)[] => view.panes.map(({ content }) => content)

describe('Kachel einer Shell', () => {
  it('ein Klick auf die Kachel zeigt die Shell allein im losen Tab; im Workspace macht er ihr Feld aktiv', async () => {
    shells.openNew()
    void view.navigate({ type: 'grid' })
    await shells.show('1')
    expect(contents()).toEqual([shell('1')])
    void view.navigate({ type: 'split', edge: 'right', content: file('a.md') })
    expect(shells.hasKeys('1')).toBe(false)
    const arranged = view.arrangement
    void view.navigate({ type: 'grid' })
    await shells.show('1')
    // Ein Zuhause (app-rahmen/92): Der Workspace-Tab kommt nach vorn, kein zweites Feld, kein neuer Tab.
    expect(contents()).toEqual([shell('1'), file('a.md')])
    expect(view.arrangement?.root).toBe(arranged?.root)
    expect(viewTabs.tabs.list).toHaveLength(2)
    expect(shells.hasKeys('1')).toBe(true)
  })
})
