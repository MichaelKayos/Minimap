import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { gate, holdModule, openBacklog } from './MainPages.testutil'

vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', async () =>
  (await import('./MainPages.testutil')).heldBoard()
)

describe('MainPages: Platzhalter, solange der Code einer Seite lädt (workflow-board/56)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    gate.release()
    vi.useRealTimers()
  })

  it('zeigt nach 300 ms „Wird geladen …“, bis die Seite da ist', async () => {
    holdModule()
    const wrapper = await openBacklog()

    vi.advanceTimersByTime(299)
    await nextTick()
    expect(wrapper.find('.page-loading').exists()).toBe(false)

    vi.advanceTimersByTime(1)
    await nextTick()
    const placeholder = wrapper.get('.page-loading')
    expect(placeholder.get('[role="status"]').text()).toBe('Wird geladen …')

    gate.release()
    await flushPromises()
    expect(wrapper.find('.page-loading').exists()).toBe(false)
    expect(wrapper.find('.stub-board').exists()).toBe(true)
  })
})
