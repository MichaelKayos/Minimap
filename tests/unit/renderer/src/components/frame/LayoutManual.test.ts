import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { single, type Content } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useManualStore } from '@src/renderer/src/stores/manual'
import LayoutArea from '@src/renderer/src/components/frame/LayoutArea.vue'
import { text } from '../preview/file-preview.testutil'

vi.mock(
  '@src/renderer/src/preview/renderer',
  async () => (await import('../preview/file-preview-worker.testutil')).rendererMock
)
const reading = session({ id: 's1', location: 'background' })
const path = 'notiz.txt'
const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))

it.each<Content>([
  { kind: 'file', path },
  { kind: 'session', id: reading.id, reading: true }
])('das Handbuch schützt das verdeckte Feld $kind vor Tastenkürzeln', async (content) => {
  const { wrapper, api } = mountWithApp(LayoutArea, {
    props: { sessions: [reading] },
    stubs: { ItemDetailView: true, EdgeDropZones: true, SessionHeader: true, SubagentStrip: true },
    api: { sessions: { history: vi.fn().mockResolvedValue([]) } }
  })
  try {
    const view = useViewStore()
    view.measured({ width: 1200, height: 800 })
    await view.navigate({ type: 'arrange', layout: single('p1', content) })
    await flushPromises()
    if (content.kind === 'file') {
      api.emit('preview.update', { slot: 'p1', path, preview: text('Alt') })
      await flushPromises()
      await wrapper.get('textarea').setValue('Entwurf')
    }
    const manual = useManualStore()
    manual.open()
    await flushPromises()
    escape()
    api.emit('app.commandRequested', 'save')
    await flushPromises()
    expect(wrapper.emitted('back')).toBeUndefined()
    expect(api.preview.save).not.toHaveBeenCalled()
    expect(view.activePane).toBe('p1')
    manual.close()
    await flushPromises()
    if (content.kind === 'file') expect(wrapper.get('textarea').element.value).toBe('Entwurf')
    escape()
    expect(wrapper.emitted('back')).toHaveLength(1)
  } finally {
    wrapper.unmount()
  }
})
