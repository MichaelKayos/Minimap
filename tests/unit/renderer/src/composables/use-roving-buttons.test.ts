import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { useRovingButtons } from '@src/renderer/src/composables/use-roving-buttons'

let wrapper: VueWrapper | undefined
afterEach(() => wrapper?.unmount())

/** Drei Knöpfe in einer Gruppe; `busy` sperrt den zweiten wie „Entwurf vergleichen“ während seiner Handlung. */
function mountGroup() {
  const busy = ref(false)
  const Host = defineComponent({
    setup() {
      const root = shallowRef<HTMLElement | null>(null)
      const roving = useRovingButtons(root, 'button')
      return () =>
        h('div', { ref: root, onFocusin: roving.focusin, onKeydown: roving.keydown }, [
          h('button', { type: 'button' }, 'Eins'),
          h('button', { type: 'button', disabled: busy.value }, 'Zwei'),
          h('button', { type: 'button' }, 'Drei')
        ])
    }
  })
  wrapper = mount(Host, { attachTo: document.body })
  const buttons = wrapper.findAll('button').map((button) => button.element as HTMLButtonElement)
  return { busy, buttons }
}
const settled = async () => {
  await nextTick()
  await new Promise((done) => setTimeout(done))
}

it('lässt dem Knopf nach seiner eigenen Handlung Tabstopp und Fokus, auch während er kurz gesperrt ist', async () => {
  const { busy, buttons } = mountGroup()
  await settled()
  expect(buttons.map((button) => button.tabIndex)).toEqual([0, -1, -1])
  buttons[1]!.focus()
  await settled()
  expect(buttons.map((button) => button.tabIndex)).toEqual([-1, 0, -1])
  busy.value = true
  await settled()
  // Ein Tabindex-Wechsel am gesperrten, fokussierten Knopf nähme ihm im Browser den Fokus.
  expect(buttons[1]!.tabIndex).toBe(0)
  busy.value = false
  await settled()
  expect(buttons.map((button) => button.tabIndex)).toEqual([-1, 0, -1])
  expect(document.activeElement).toBe(buttons[1])
})

it('gibt den Tabstopp weiter, wenn der aktive Knopf verschwindet', async () => {
  const { buttons } = mountGroup()
  await settled()
  buttons[2]!.focus()
  await settled()
  buttons[2]!.remove()
  await settled()
  expect(buttons.slice(0, 2).map((button) => button.tabIndex)).toEqual([0, -1])
})
