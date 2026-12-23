import { flushPromises } from '@vue/test-utils'
import { afterEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { useRibbonCounts } from '@src/renderer/src/composables/use-ribbon-counts'

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

/** Hängt das Composable in eine Komponente mit Pinia und Fake-API und gibt seine Werte zurück. */
export async function counts() {
  let result: ReturnType<typeof useRibbonCounts> | undefined
  const Probe = defineComponent({
    setup() {
      result = useRibbonCounts()
      return () => h('span')
    }
  })
  const { wrapper } = mountWithApp(Probe)
  unmount = () => wrapper.unmount()
  await flushPromises()
  return result!
}
