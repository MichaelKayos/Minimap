import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import { browser } from '@src/shared/contract/browser'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useInterviewsStore } from '@src/renderer/src/stores/studio-assistants/interviews'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { providePluginSlots } from '@src/renderer/src/plugins'
import { useViewStore } from '@src/renderer/src/stores/view'
import { fakeApi } from '../../../api-module'

const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } as const
it('öffnet eine Quelle als Tab, zeigt das Studio und merkt sich die Tabs', async () => {
  setActivePinia(createPinia())
  fakeApi().answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  fakeApi().answer(browser.save, () => true)
  fakeApi().answer(browser.openTab, () => ({ documentEpoch: 1 }))
  // Das Studio meldet seinen Sprung mit seinem Store an (bis erweiterungen/36). Das Interview ist ein Reiter der
  // Assistenten auf der Bühne (`design-studio.tabs`, erweiterungen/31): Ihre Beiträge stehen wie im Fenster.
  providePluginSlots()
  useStudioStore()
  const interviews = useInterviewsStore()
  interviews.visible = true
  const store = useBrowserTabsStore()
  await store.openTab(dev, { prototypeId: 'pr-1' })
  expect(useViewStore().page).toBe('studio')
  expect(interviews.visible).toBe(false)
  expect(store.tabs).toHaveLength(1)
  // Mit Prototyp: Seine Session bestimmt die Wurzel einer Datei (S12, design-studio/11).
  expect(fakeApi().browser.openTab).toHaveBeenCalledWith({ tabId: store.activeId, source: dev, prototypeId: 'pr-1' })
  expect(fakeApi().browser.save).toHaveBeenLastCalledWith({
    tabs: [{ source: dev, prototypeId: 'pr-1', viewport: { preset: 'fit' } }],
    active: 0,
    draft: null
  })
})
