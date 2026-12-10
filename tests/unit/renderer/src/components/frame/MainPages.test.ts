import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { useViewStore } from '@src/renderer/src/stores/view'

/** Das Board-Modul kommt erst, wenn der Test es freigibt: so lange lädt sein Code. */
const gate = vi.hoisted(() => ({ release: (): void => undefined, ready: Promise.resolve() }))

vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', async () => {
  await gate.ready
  return {
    __esModule: true,
    default: defineComponent({ name: 'WorkflowView', render: () => h('section', { class: 'stub-board' }) })
  }
})

function holdModule(): void {
  gate.ready = new Promise<void>((resolve) => (gate.release = resolve))
}

async function openBacklog(): Promise<ReturnType<typeof mountWithApp>['wrapper']> {
  // Frisch geladen, damit `defineAsyncComponent` das Board-Modul nicht schon aus einem anderen Test kennt.
  const { default: MainPages } = (await import('@src/renderer/src/components/frame/MainPages.vue')) as {
    default: Component
  }
  const { wrapper } = mountWithApp(MainPages, { props: { environmentPath: '/projekt', hidden: false } })
  await useViewStore().navigate({ type: 'features' })
  await nextTick()
  return wrapper
}

describe('MainPages: Platzhalter, solange der Code einer Seite lädt (workflow-board/56)', () => {
  beforeEach(() => {
    vi.resetModules()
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
