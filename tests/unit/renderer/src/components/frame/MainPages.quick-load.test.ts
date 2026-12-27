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

  it('zeigt keinen Platzhalter, wenn die Seite vor 300 ms da ist', async () => {
    holdModule()
    const wrapper = await openBacklog()

    vi.advanceTimersByTime(100)
    gate.release()
    await flushPromises()
    vi.advanceTimersByTime(500)
    await nextTick()

    expect(wrapper.find('.page-loading').exists()).toBe(false)
    expect(wrapper.find('.stub-board').exists()).toBe(true)
  })
})
