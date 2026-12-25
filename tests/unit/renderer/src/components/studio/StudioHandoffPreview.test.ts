import { afterEach, describe, expect, it, vi } from 'vitest'
import StudioHandoffPreview from '@src/renderer/src/components/studio/StudioHandoffPreview.vue'
import { useStudioHandoffsStore } from '@src/renderer/src/stores/studio-handoffs'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function preview() {
  const { wrapper } = mountWithApp(StudioHandoffPreview, { attach: true })
  mounted = wrapper
  const store = useStudioHandoffsStore()
  store.preview = { id: 'ho-01', instruction: 'Bitte umsetzen' }
  await wrapper.vm.$nextTick()
  return { wrapper, store }
}

describe('Vorschau des Auftrags (design-studio/17)', () => {
  it('nennt den Grund einer Ablehnung als Wort, unbekannte Gründe allgemein', async () => {
    const { wrapper, store } = await preview()
    expect(wrapper.find('[data-handoff-problem]').exists()).toBe(false)
    store.problem = 'queued'
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-handoff-problem]').text()).toBe('Es wartet schon ein Auftrag')
    store.problem = 'gone'
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-handoff-problem]').text()).toBe('Nicht mehr da')
    store.problem = 'no-session'
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-handoff-problem]').text()).toBe('Nicht angelegt')
    store.problem = 'unsupported-session'
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-handoff-problem]').text()).toContain('Claude-Code-Session')
  })

  it('sendet im Feld mit Strg+Enter, schließt mit Escape und lässt andere Tasten durch', async () => {
    const { wrapper, store } = await preview()
    const send = vi.spyOn(store, 'send').mockResolvedValue()
    const close = vi.spyOn(store, 'close')
    const field = wrapper.get('textarea')
    await field.trigger('keydown', { key: 'Enter' })
    await field.trigger('keydown', { key: 'a', ctrlKey: true })
    expect(send).not.toHaveBeenCalled()
    await field.trigger('keydown', { key: 'Enter', ctrlKey: true })
    await field.trigger('keydown', { key: 'Enter', metaKey: true })
    expect(send).toHaveBeenCalledTimes(2)
    await field.trigger('keydown', { key: 'Escape' })
    expect(close).toHaveBeenCalledTimes(1)
  })
})
