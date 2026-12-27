import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import WhiteboardEditor from '@src/renderer/src/components/whiteboards/WhiteboardEditor.vue'

/** Was der Editor zeigt, wenn die Datei sich nicht zeigen lässt, und der Weg zurück. */

const leaving = vi.fn(() => Promise.resolve(true))
vi.mock('@src/renderer/src/components/canvas/CanvasView.vue', () => ({
  __esModule: true,
  default: defineComponent({
    name: 'CanvasView',
    props: { path: String, scope: String, active: Boolean, name: String },
    emits: ['mode', 'close'],
    setup: (_props, { expose }) => {
      expose({ confirmLeave: () => leaving() })
      return () => h('div', { class: 'canvas-stub' })
    }
  })
}))

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  leaving.mockReset().mockResolvedValue(true)
})

async function open() {
  const api = createFakeApi()
  api.answer(contract.whiteboardLibrary.read, () => ({ kind: 'unavailable', reason: 'missing' }))
  const { wrapper } = mountWithApp(WhiteboardEditor, {
    api,
    props: { board: { scope: 'project', path: 'docs/plan.canvas', name: 'Plan' } },
    attach: true
  })
  mounted = wrapper
  await vi.waitFor(() => expect(wrapper.find('.canvas-stub').exists()).toBe(true))
  const canvas = wrapper.getComponent({ name: 'CanvasView' })
  const mode = async (next: string) => {
    canvas.vm.$emit('mode', next)
    await flushPromises()
  }
  return { wrapper, canvas, mode }
}

describe('Editor eines Boards, dessen Datei sich nicht zeigen lässt', () => {
  it.each([
    ['invalidAtStart', 'Kein gültiges Canvas'],
    ['tooLarge', 'Zu groß'],
    ['unavailable', 'Datei fehlt']
  ])('%s: Name und Grund stehen da, „Schließen“ führt zurück', async (state, reason) => {
    const { wrapper, mode } = await open()
    await mode('loading')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    await mode(state)
    expect(wrapper.get('[role="alert"]').text()).toContain(reason)
    expect(wrapper.get('#whiteboard-editor-title').text()).toBe('Plan')
    const back = wrapper.get('button')
    expect(back.text()).toBe('Schließen')
    await back.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('close')).toHaveLength(1)
    // Wieder lesbar: Die Fläche steht da, der Grund ist fort.
    await mode('edit')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('„Schließen“ im Hinweis der Canvas fragt nach Ungespeichertem und schließt dann', async () => {
    const { wrapper, canvas } = await open()
    leaving.mockResolvedValueOnce(false)
    canvas.vm.$emit('close')
    await flushPromises()
    expect(wrapper.emitted('close')).toBeUndefined()
    canvas.vm.$emit('close')
    await flushPromises()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
