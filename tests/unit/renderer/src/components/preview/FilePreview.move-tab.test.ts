import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import type { PaneId } from '@src/shared/pane'
import { text } from './file-preview.testutil'

/**
 * Ein Feld zieht in einen Tab, der schon montiert ist (app-rahmen/100): Wie in `LayoutArea` je montiertem Tab ein
 * Ausschnitt nach seiner ID. Vue baut das neue Feld im Ziel auf, bevor das alte im Quell-Tab abgebaut wird; der
 * Entwurf muss trotzdem mitkommen.
 */

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

const path = 'docs/notiz.txt'

/** Die montierten Tabs, der erste hält die Datei im Feld `p1`. */
const Tabs = defineComponent({
  props: { tabs: { type: Array as () => { id: string; file: boolean }[], required: true } },
  setup(props) {
    return () =>
      h(
        'div',
        props.tabs.map((tab) => h('section', { key: tab.id }, tab.file ? [h(FilePreview, { path, pane: 'p1' })] : []))
      )
  }
})

it('der Entwurf zieht in den montierten Ziel-Tab mit; dort fragt Schließen nach ihm, kein alter Eintrag bleibt', async () => {
  const tabs = shallowRef([
    { id: 'L', file: true },
    { id: 'W', file: false }
  ])
  const { wrapper, api } = mountWithApp(Tabs, {
    props: { tabs: tabs.value },
    stubs: { CanvasView: true, MarkdownView: true }
  })
  const send = async () => {
    api.emit('preview.update', { slot: 'p1', path, preview: text('eins') })
    await flushPromises()
  }
  await send()
  vi.spyOn(useViewTabsStore(), 'paneOfFile').mockReturnValue('p1' as PaneId)
  await wrapper.get('textarea').setValue('eins und mehr')
  await wrapper.setProps({ tabs: [{ id: 'W', file: true }] })
  await send()
  expect((wrapper.get('section textarea').element as HTMLTextAreaElement).value).toBe('eins und mehr')
  const editing = useEditingStore()
  expect(editing.hasUnsaved()).toBe(true)
  expect(editing.takeParked(path)).toBeUndefined()
  expect(api.preview.save).not.toHaveBeenCalled()
  wrapper.unmount()
})
